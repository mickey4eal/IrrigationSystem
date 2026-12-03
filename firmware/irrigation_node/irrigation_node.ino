/*
 * IrrigationSystem — Arduino node firmware
 * -----------------------------------------
 * Speaks the newline-delimited JSON protocol expected by SerialDeviceGateway.
 *
 * Host -> device (commands, one JSON object per line):
 *   {"cmd":"activate","zone":1}
 *   {"cmd":"deactivate","zone":1}
 *
 * Device -> host (telemetry, one line per zone every REPORT_INTERVAL_MS):
 *   {"zone":1,"moisture":42.0,"temp":18.5,"flow":0.80}
 *
 * No external libraries required (hand-rolled minimal parsing).
 *
 * ===========================================================================
 *  TWO PROFILES — pick one with BENCH_PROFILE below.
 * ===========================================================================
 *  BENCH_PROFILE 1 : "NEWEST RFID Starter Kit" bench test — single zone.
 *      Uses ONLY parts in that kit, no water hardware required:
 *        - Relay Module   -> stands in for the valve driver (clicks on activate)
 *        - on-board LED    -> mirrors the valve state (visual confirmation)
 *        - LM35           -> real temperature
 *        - Water test module -> stand-in "moisture" (resistive; demo only)
 *      No flow meter -> flow is omitted from the frame.
 *
 *  BENCH_PROFILE 0 : Field wiring — multiple zones, capacitive moisture
 *      sensors, and a hall-effect flow meter. See wiring notes further down.
 */
#define BENCH_PROFILE 1

// ===========================================================================
#if BENCH_PROFILE
// ---- Bench configuration (RFID Starter Kit, single zone) -------------------
const int NUM_ZONES = 1;
const int relayPins[NUM_ZONES] = {8};      // relay module IN -> D8
const bool RELAY_ACTIVE_LOW = true;        // most kit relay boards are ACTIVE-LOW

const int LED_PIN = 13;                    // on-board LED mirrors zone 1

const int LM35_PIN = A0;                   // LM35 Vout (10 mV/°C) -> A0
const int WATER_PIN = A1;                  // water-test module signal -> A1
const int WATER_POWER_PIN = 7;             // power the water probe only while reading
                                           // (D7 -> module VCC) to slow corrosion
// Calibrate the water module: note the raw analogRead in air vs. submerged.
const int WATER_DRY = 0;                   // in air (0%)
const int WATER_WET = 640;                 // fully wet (100%)

// ===========================================================================
#else
// ---- Field configuration (multi-zone, capacitive moisture + flow) ---------
const int NUM_ZONES = 3;
const int relayPins[NUM_ZONES]    = {4, 5, 6};        // relay/MOSFET per zone
const int moisturePins[NUM_ZONES] = {A0, A1, A2};     // CAPACITIVE moisture sensors
const bool RELAY_ACTIVE_LOW = false;                  // true for active-low boards

// Capacitive sensor calibration (raw ADC): dry-air vs. submerged.
const int MOISTURE_AIR   = 620;   // dry (0%)
const int MOISTURE_WATER = 310;   // submerged (100%)

// Hall-effect flow meter (e.g. YF-S201 ≈ 450 pulses/L) on an interrupt pin.
const int FLOW_PIN = 2;
const float PULSES_PER_LITRE = 450.0;
volatile unsigned long flowPulses = 0;
void flowISR() { flowPulses++; }
#endif
// ===========================================================================

const unsigned long REPORT_INTERVAL_MS = 1000;

// ---- Shared state ----------------------------------------------------------
bool zoneActive[NUM_ZONES];
unsigned long lastReport = 0;
char lineBuf[64];
byte lineLen = 0;

void setZone(int zone, bool on) {
  int idx = zone - 1;                       // zones are 1-based on the wire
  if (idx < 0 || idx >= NUM_ZONES) return;
  zoneActive[idx] = on;
  bool level = RELAY_ACTIVE_LOW ? !on : on;
  digitalWrite(relayPins[idx], level ? HIGH : LOW);
#if BENCH_PROFILE
  if (idx == 0) digitalWrite(LED_PIN, on ? HIGH : LOW);
#endif
}

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < NUM_ZONES; i++) {
    pinMode(relayPins[i], OUTPUT);
    zoneActive[i] = false;
    setZone(i + 1, false);
  }
#if BENCH_PROFILE
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  pinMode(WATER_POWER_PIN, OUTPUT);
  digitalWrite(WATER_POWER_PIN, LOW);
#else
  pinMode(FLOW_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(FLOW_PIN), flowISR, RISING);
#endif
}

void loop() {
  readSerial();
  unsigned long now = millis();
  if (now - lastReport >= REPORT_INTERVAL_MS) {
    reportZones(now - lastReport);
    lastReport = now;
  }
}

// ---- Command parsing -------------------------------------------------------
void readSerial() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\n' || c == '\r') {
      if (lineLen > 0) { lineBuf[lineLen] = '\0'; handleCommand(lineBuf); lineLen = 0; }
    } else if (lineLen < sizeof(lineBuf) - 1) {
      lineBuf[lineLen++] = c;
    }
  }
}

// Minimal: look for "activate"/"deactivate" and the integer after "zone".
void handleCommand(const char* line) {
  bool activate = strstr(line, "\"activate\"") != NULL;
  bool deactivate = strstr(line, "\"deactivate\"") != NULL;
  if (!activate && !deactivate) return;

  const char* z = strstr(line, "zone");
  if (z == NULL) return;
  while (*z && (*z < '0' || *z > '9')) z++;   // skip to the first digit after "zone"
  int zone = atoi(z);
  if (zone > 0) setZone(zone, activate);
}

// ---- Sensor reads ----------------------------------------------------------
#if BENCH_PROFILE
float readTempC() {
  int raw = analogRead(LM35_PIN);
  return raw * (5.0 / 1023.0) * 100.0;   // LM35: 10 mV per °C
}

int readMoisturePercent(int /*idx*/) {
  digitalWrite(WATER_POWER_PIN, HIGH);   // energize probe just for the reading
  delay(10);
  int raw = analogRead(WATER_PIN);
  digitalWrite(WATER_POWER_PIN, LOW);
  long pct = map(raw, WATER_DRY, WATER_WET, 0, 100);
  return (int)constrain(pct, 0, 100);
}
#else
int readMoisturePercent(int idx) {
  int raw = analogRead(moisturePins[idx]);
  long pct = map(raw, MOISTURE_AIR, MOISTURE_WATER, 0, 100);
  return (int)constrain(pct, 0, 100);
}
#endif

// ---- Telemetry -------------------------------------------------------------
void reportZones(unsigned long elapsedMs) {
#if !BENCH_PROFILE
  // Snapshot & reset the pulse counter atomically.
  noInterrupts();
  unsigned long pulses = flowPulses;
  flowPulses = 0;
  interrupts();
  float litres = pulses / PULSES_PER_LITRE;
  float litresPerSec = elapsedMs > 0 ? litres / (elapsedMs / 1000.0) : 0.0;
#else
  (void)elapsedMs;
  float tempC = readTempC();   // one LM35 on the bench, shared across the (single) zone
#endif

  for (int i = 0; i < NUM_ZONES; i++) {
    Serial.print("{\"zone\":");
    Serial.print(i + 1);
    Serial.print(",\"moisture\":");
    Serial.print(readMoisturePercent(i));
#if BENCH_PROFILE
    Serial.print(",\"temp\":");
    Serial.print(tempC, 1);
#else
    // One supply flow meter: attribute measured flow to active zone(s).
    Serial.print(",\"flow\":");
    Serial.print(zoneActive[i] ? litresPerSec : 0.0, 2);
#endif
    Serial.println("}");
  }
}
