# Firmware & hardware bring-up

`irrigation_node/irrigation_node.ino` is the Arduino/ESP32 sketch that talks to the
backend's `SerialDeviceGateway` over USB using newline-delimited JSON.

## Protocol

Host → device (commands):
```
{"cmd":"activate","zone":1}
{"cmd":"deactivate","zone":1}
```
Device → host (telemetry, one line per zone, ~1 Hz):
```
{"zone":1,"moisture":42.0,"flow":0.80}
```
`moisture` is %, `flow` is L/s. `temp` and `rain` are optional — add them to the
frame if you wire those sensors (the gateway already maps them).

## Bench profile — "NEWEST RFID Starter Kit" (single zone, no water hardware)

Set `#define BENCH_PROFILE 1` at the top of the sketch (this is the default). It uses only
parts from that kit so you can prove the full software→serial→relay→telemetry loop today:

| Kit part | Arduino pin | Role |
|---|---|---|
| Relay module `IN` | **D8** | valve driver stand-in (clicks on activate) |
| on-board LED | **D13** | mirrors zone-1 valve state |
| LM35 `Vout` | **A0** | real temperature (10 mV/°C) |
| Water-test module signal | **A1** | stand-in "moisture" (resistive — demo only) |
| Water-test module `VCC` | **D7** | powered only during a read, to slow corrosion |

Power the relay module and LM35 from the UNO's 5V/GND. The kit relay board is **active-low**,
so the sketch sets `RELAY_ACTIVE_LOW = true` in this profile. Calibrate `WATER_DRY`/`WATER_WET`
by noting the raw `analogRead` with the probe in air vs. in water. No flow meter → the `flow`
field is omitted (water-usage will read ~0, which is expected on the bench).

This proves everything except moving water. For a real system, switch to `BENCH_PROFILE 0`
and add a 12 V solenoid valve, a capacitive moisture sensor, and a hall-effect flow meter.

## Wiring (field profile, `BENCH_PROFILE 0`, per zone)

- `relayPins[z]` → relay/MOSFET input driving a **12 V solenoid valve** (flyback diode across the coil).
  Set `RELAY_ACTIVE_LOW = true` if your relay board is active-low.
- `moisturePins[z]` → **capacitive** soil moisture sensor (analog). Calibrate `MOISTURE_AIR`/`MOISTURE_WATER`.
- `FLOW_PIN` → hall-effect flow meter on an interrupt-capable pin. Calibrate `PULSES_PER_LITRE`.
- Common ground between the board and the 12 V valve supply; keep the 5 V logic and 12 V valve rails otherwise separate.

⚠️ Never drive a solenoid directly from a microcontroller pin.

## Switching the app from simulator to hardware

In `appsettings.json` (or env vars):
```json
"UseSimulator": false,
"Serial": { "PortName": "/dev/ttyUSB0", "BaudRate": 9600 }
```
- Windows: `PortName` like `COM3`. Linux/Pi: `/dev/ttyUSB0` (CH340) or `/dev/ttyACM0` (Uno).
- Env var form: `UseSimulator=false`, `Serial__PortName=/dev/ttyUSB0`.

When `UseSimulator=false` the simulator engine and the `/simulator/*` endpoints are
**not** registered (the Simulator page in the UI won't have a backend). Everything else
— schedules, manual control, alerts, usage, weather — works against the real device.

## Running in Docker with a serial device

Pass the USB device (and grant access) to the container:
```bash
docker run -d --name irrigation -p 8080:8080 \
  -v irrigation-data:/data \
  --device=/dev/ttyUSB0 \
  -e UseSimulator=false -e Serial__PortName=/dev/ttyUSB0 \
  -e Jwt__Key="<secret>" \
  irrigation
```
On the Pi, the invoking user must be in the `dialout` group to access the port.

## First-light checklist

1. Flash the sketch; open the Arduino Serial Monitor at 9600 — you should see telemetry lines.
2. Send `{"cmd":"activate","zone":1}` from the monitor — the zone-1 relay should click on.
3. Close the monitor (it holds the port), start the API with `UseSimulator=false`.
4. In the UI, activate zone 1 — the relay clicks, and moisture/flow readings appear live.
