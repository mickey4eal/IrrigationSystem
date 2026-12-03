using System.Collections.Concurrent;
using System.IO.Ports;
using System.Text.Json;
using IrrigationSystem.Application.Interfaces;
using IrrigationSystem.Domain.Enums;
using Microsoft.Extensions.Logging;

namespace IrrigationSystem.Infrastructure.Serial;

/// <summary>
/// Talks to an Arduino/microcontroller over a serial line using newline-delimited JSON.
///
/// Outgoing commands (host → device):
///   {"cmd":"activate","zone":1}
///   {"cmd":"deactivate","zone":1}
///
/// Incoming frames (device → host), one JSON object per line, emitted continuously:
///   {"zone":1,"moisture":42.0,"temp":18.5,"flow":1.2,"rain":0.0}
///
/// The reader runs on a background thread, keeps the latest value per (zone, sensor),
/// and transparently reopens the port if it drops.
/// </summary>
public sealed class SerialDeviceGateway : IDeviceGateway, IDisposable
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNameCaseInsensitive = true };

    private readonly SerialOptions _options;
    private readonly ILogger<SerialDeviceGateway> _logger;
    private readonly ConcurrentDictionary<(int ZoneId, SensorType Type), (double Value, DateTime Timestamp)> _readings = new();
    private readonly CancellationTokenSource _cts = new();
    private readonly object _writeLock = new();

    private SerialPort? _port;
    private readonly Thread _reader;

    public SerialDeviceGateway(SerialOptions options, ILogger<SerialDeviceGateway> logger)
    {
        _options = options;
        _logger = logger;
        _reader = new Thread(ReadLoop) { IsBackground = true, Name = "serial-reader" };
        _reader.Start();
    }

    public Task ActivateZoneAsync(int zoneId, CancellationToken ct = default)
    {
        Send($"{{\"cmd\":\"activate\",\"zone\":{zoneId}}}");
        return Task.CompletedTask;
    }

    public Task DeactivateZoneAsync(int zoneId, CancellationToken ct = default)
    {
        Send($"{{\"cmd\":\"deactivate\",\"zone\":{zoneId}}}");
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<(int ZoneId, SensorType Type, double Value, DateTime Timestamp)>> ReadSensorsAsync(CancellationToken ct = default)
    {
        IReadOnlyList<(int, SensorType, double, DateTime)> snapshot = _readings
            .Select(kv => (kv.Key.ZoneId, kv.Key.Type, kv.Value.Value, kv.Value.Timestamp))
            .ToList();
        return Task.FromResult(snapshot);
    }

    private void Send(string json)
    {
        try
        {
            lock (_writeLock)
            {
                if (_port is { IsOpen: true })
                    _port.WriteLine(json);
                else
                    _logger.LogWarning("Serial port not open; dropped command {Json}", json);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to write serial command {Json}", json);
        }
    }

    private void ReadLoop()
    {
        while (!_cts.IsCancellationRequested)
        {
            try
            {
                EnsureOpen();
                var line = _port!.ReadLine();
                ParseFrame(line);
            }
            catch (TimeoutException)
            {
                // No data this interval — normal; loop again.
            }
            catch (Exception ex) when (!_cts.IsCancellationRequested)
            {
                _logger.LogError(ex, "Serial read error on {Port}; will retry", _options.PortName);
                ClosePort();
                Thread.Sleep(2000); // back off before reopening
            }
        }
    }

    private void EnsureOpen()
    {
        if (_port is { IsOpen: true }) return;

        var port = new SerialPort(_options.PortName, _options.BaudRate)
        {
            NewLine = "\n",
            ReadTimeout = 2000,
            WriteTimeout = 2000,
        };
        port.Open();
        _port = port;
        _logger.LogInformation("Serial port {Port} opened at {Baud} baud", _options.PortName, _options.BaudRate);
    }

    private void ClosePort()
    {
        try
        {
            lock (_writeLock)
            {
                _port?.Dispose();
                _port = null;
            }
        }
        catch { /* best effort */ }
    }

    private void ParseFrame(string line)
    {
        if (string.IsNullOrWhiteSpace(line)) return;

        SensorFrame? frame;
        try
        {
            frame = JsonSerializer.Deserialize<SensorFrame>(line, JsonOpts);
        }
        catch (JsonException)
        {
            _logger.LogDebug("Ignoring non-JSON serial line: {Line}", line);
            return;
        }

        if (frame is null || frame.Zone <= 0) return;

        var now = DateTime.UtcNow;
        if (frame.Moisture is { } m) _readings[(frame.Zone, SensorType.Moisture)] = (m, now);
        if (frame.Temp is { } t) _readings[(frame.Zone, SensorType.Temperature)] = (t, now);
        if (frame.Flow is { } f) _readings[(frame.Zone, SensorType.Flow)] = (f, now);
        if (frame.Rain is { } r) _readings[(frame.Zone, SensorType.Rain)] = (r, now);
    }

    public void Dispose()
    {
        _cts.Cancel();
        ClosePort();
        _cts.Dispose();
    }

    private sealed class SensorFrame
    {
        public int Zone { get; set; }
        public double? Moisture { get; set; }
        public double? Temp { get; set; }
        public double? Flow { get; set; }
        public double? Rain { get; set; }
    }
}
