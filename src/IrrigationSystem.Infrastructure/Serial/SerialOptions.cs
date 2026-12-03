namespace IrrigationSystem.Infrastructure.Serial;

public class SerialOptions
{
    // e.g. "COM3" on Windows, "/dev/ttyUSB0" or "/dev/ttyACM0" on Linux/Pi.
    public string PortName { get; set; } = "COM3";
    public int BaudRate { get; set; } = 9600;
}
