import http from "node:http";
import QRCode from "qrcode";

/**
 * Serves:
 * 1) Visual Digital Twin & Fault-Injection Panel at GET http://localhost:4099/
 *    (renders virtual TFT 2.4" 320x240 screen + real scannable SVG QR + 8 scenario buttons)
 * 2) Control REST API:
 *    - GET  /sim/state
 *    - GET  /sim/packets
 *    - GET  /sim/qr.svg
 *    - POST /sim/command   { "command": "door open" }
 */
export function startControlServer({ port = 4099, controller }) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === "GET" && url.pathname === "/sim/state") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(controller.getFullStatus()));
      return;
    }

    if (req.method === "GET" && url.pathname === "/sim/packets") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(controller.recentPackets));
      return;
    }

    if (req.method === "GET" && url.pathname === "/sim/qr.svg") {
      const qrUrl = controller.engine.getQrUrl();
      const svg = await QRCode.toString(qrUrl, {
        type: "svg",
        errorCorrectionLevel: "M",
        margin: 2,
        width: 140,
      });
      res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8" });
      res.end(svg);
      return;
    }

    if (req.method === "POST" && url.pathname === "/sim/command") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", async () => {
        try {
          const parsed = JSON.parse(body || "{}");
          const out = await controller.executeCommand(String(parsed.command || ""));
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: true, output: out, state: controller.getFullStatus() }));
        } catch (err) {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderTwinHtml());
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", () => resolve(server));
  });
}

function renderTwinHtml() {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ColdBox Digital Twin Simulator — Nhóm 32</title>
  <style>
    :root {
      --bg: #0b1120; --panel: #131c31; --border: #24324d;
      --text: #e2e8f0; --muted: #94a3b8; --ok: #22c55e;
      --warn: #f59e0b; --err: #ef4444; --accent: #38bdf8;
    }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, sans-serif; }
    body { margin: 0; padding: 20px; background: var(--bg); color: var(--text); }
    h1 { margin: 0 0 6px; font-size: 20px; display: flex; align-items: center; gap: 10px; }
    .sub { color: var(--muted); font-size: 13px; margin-bottom: 18px; }
    .grid { display: grid; grid-template-columns: 380px 1fr; gap: 18px; }
    @media (max-width: 920px) { .grid { grid-template-columns: 1fr; } }
    .card { background: var(--panel); border: 1px solid var(--border); border-radius: 12px; padding: 16px; min-width: 0; }
    .card h2 { margin: 0 0 12px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--accent); }
    /* Simulated 320x240 ILI9341 TFT Screen */
    .tft-bezel { background: #05070e; border: 4px solid #334155; border-radius: 10px; padding: 10px; width: 344px; margin: 0 auto; }
    .tft { width: 320px; height: 240px; background: #071324; border: 1px solid #1e293b; display: flex; flex-direction: column; justify-content: space-between; padding: 8px; position: relative; transition: opacity 0.25s; }
    .tft.dimmed { opacity: 0.62; }
    .tft-top { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; padding-bottom: 5px; border-bottom: 1px solid #1e3a5f; }
    .tft-body { display: flex; justify-content: space-between; align-items: center; flex: 1; padding: 6px 0; }
    .tft-metrics { flex: 1; }
    .big-temp { font-size: 30px; font-weight: 800; color: #38bdf8; line-height: 1.1; }
    .big-rh { font-size: 20px; font-weight: 700; color: #a7f3d0; margin-top: 2px; }
    .small-row { font-size: 11px; color: #cbd5e1; margin-top: 4px; font-family: Consolas, monospace; }
    .qr-box { width: 126px; height: 126px; background: #fff; border-radius: 4px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .qr-box img { width: 122px; height: 122px; }
    .tft-bar { font-size: 11px; font-weight: 700; text-align: center; padding: 4px; border-radius: 4px; background: var(--ok); color: #04130a; }
    .btn-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
    button { background: #1e293b; color: var(--text); border: 1px solid #334155; padding: 7px 11px; border-radius: 7px; cursor: pointer; font-size: 12px; font-weight: 600; }
    button:hover { border-color: var(--accent); background: #26354d; }
    button.active-fault { background: #7f1d1d; border-color: var(--err); color: #fecaca; }
    button.active-ok { background: #14532d; border-color: var(--ok); }
    .hw-btns { display: flex; justify-content: center; gap: 10px; margin-top: 12px; }
    .hw-btns button { border-radius: 20px; padding: 8px 14px; background: #0f172a; }
    pre { background: #060a14; border: 1px solid var(--border); border-radius: 8px; padding: 10px; font-size: 11.5px; max-height: 250px; overflow-y: auto; font-family: Consolas, monospace; margin: 0; color: #cbd5e1; }
    .kv { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; font-size: 12px; margin-top: 12px; }
    .kv div { background: #0b1325; padding: 7px 10px; border-radius: 6px; border: 1px solid #1e293b; }
    .inputs { display: flex; gap: 8px; align-items: center; margin-bottom: 12px; flex-wrap: wrap; }
    input, select { background: #0b1325; border: 1px solid #334155; color: #fff; padding: 6px 9px; border-radius: 6px; width: 85px; font-size: 12px; }
  </style>
</head>
<body>
  <h1>🧊 ColdBox IoT Digital Twin (ESP32-S3 N16R8 Simulator)</h1>
  <div class="sub" id="metaLine">Đang kết nối Simulator...</div>

  <div class="grid">
    <div class="card">
      <h2>Màn hình TFT 2.4" ILI9341 (320×240) + 4 Nút cứng</h2>
      <div class="tft-bezel">
        <div class="tft" id="tftScreen">
          <div class="tft-top">
            <span id="tftBoxId">BOX_N32_01</span>
            <span id="tftNet">WIFI: ON</span>
            <span id="tftPwr">12V AC</span>
            <span id="tftMode">PID</span>
          </div>
          <div class="tft-body">
            <div class="tft-metrics">
              <div class="big-temp" id="tftTemp">--.- °C</div>
              <div class="big-rh" id="tftRh">--.- %RH</div>
              <div class="small-row" id="tftSet">Set: 15.0°C | 65%</div>
              <div class="small-row" id="tftHot">T_hot: --.-°C</div>
              <div class="small-row" id="tftPwm">RPWM: 0/255 | HUM: OFF</div>
              <div class="small-row" id="tftSeq">Seq: #0</div>
            </div>
            <div class="qr-box"><img id="qrImg" src="/sim/qr.svg" alt="QR" /></div>
          </div>
          <div class="tft-bar" id="tftBar">INIT</div>
        </div>
      </div>
      <div class="hw-btns">
        <button onclick="cmd('mode toggle')">MODE</button>
        <button onclick="nudgeTemp(0.5)">UP (+0.5°)</button>
        <button onclick="nudgeTemp(-0.5)">DOWN (-0.5°)</button>
        <button onclick="cmd('clear fault')">OK / CLEAR</button>
      </div>
      <div class="kv">
        <div>Hash tip: <code id="hashTip">----</code></div>
        <div>Offline tồn đọng: <strong id="unsyncedCnt">0</strong> bản ghi</div>
      </div>
    </div>

    <div class="card">
      <h2>Bảng Tiêm Lỗi Phần Cứng & Mạng (Fault Injection)</h2>
      <div class="btn-row">
        <button id="btnDoor" onclick="toggleDoor()">🚪 Nắp thùng: ĐÓNG</button>
        <button id="btnPwr" onclick="togglePwr()">🔌 Nguồn 12V: BẬT</button>
        <button id="btnNet" onclick="toggleNet()">📡 Wi-Fi MQTT: ONLINE</button>
        <button id="btnMockAck" onclick="toggleMockAck()">🧪 Tự ACK /sync (Khi chưa bật Backend): TẮT</button>
      </div>
      <div class="btn-row">
        <button id="btnSht30" onclick="toggleFault('sht30')">⚠️ Đứt SHT30</button>
        <button id="btnDs18" onclick="toggleFault('ds18b20')">⚠️ Đứt DS18B20</button>
        <button id="btnFan" onclick="toggleFault('fan')">🔥 Kẹt quạt nóng (>=65°C)</button>
      </div>

      <h2>Cấu hình & Tua Thời Gian (Time-Warp)</h2>
      <div class="inputs">
        <label style="font-size:12px">T_set (°C):</label>
        <input type="number" id="inTset" step="0.5" min="2" max="25" value="15.0" />
        <label style="font-size:12px">RH_set (%):</label>
        <input type="number" id="inRhset" step="1" min="40" max="80" value="65.0" />
        <select id="inMode" style="width:120px">
          <option value="PID">PID-PWM</option>
          <option value="HYSTERESIS">HYSTERESIS</option>
        </select>
        <button onclick="applySet()">Gửi Cấu hình</button>
        <span style="margin-left:auto;font-size:12px">Time-Warp:</span>
        <button onclick="cmd('warp 1')">1x</button>
        <button onclick="cmd('warp 5')">5x</button>
        <button onclick="cmd('warp 10')">10x</button>
      </div>

      <h2>8 Kịch bản Tự động (03_SIMULATOR_CONTRACT.md)</h2>
      <div class="btn-row">
        <button onclick="cmd('scenario SCEN_01')">SCEN_01: PID↔Hyst</button>
        <button onclick="cmd('scenario SCEN_02')">SCEN_02: Mở nắp >35s</button>
        <button onclick="cmd('scenario SCEN_03')">SCEN_03: Mất 12V UPS</button>
        <button onclick="cmd('scenario SCEN_04')">SCEN_04: Lỗi SHT30</button>
        <button onclick="cmd('scenario SCEN_05')">SCEN_05: Lỗi DS18B20</button>
        <button onclick="cmd('scenario SCEN_06')">SCEN_06: Quá nhiệt 65°C</button>
        <button onclick="cmd('scenario SCEN_07')">SCEN_07: Offline Sync</button>
        <button onclick="cmd('scenario SCEN_08')">SCEN_08: Tamper Audit</button>
      </div>

      <h2>Luồng gói tin MQTT & Chuỗi Hash Realtime</h2>
      <pre id="pktLog">Đang chờ bản tin...</pre>
    </div>
  </div>

  <script>
    let cur = null;
    let lastQrSeq = -1;

    async function cmd(c) {
      await fetch('/sim/command', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ command: c })
      });
      await refresh();
    }

    function toggleDoor() { if (cur) cmd(cur.engine.door_open ? 'door close' : 'door open'); }
    function togglePwr() { if (cur) cmd(cur.engine.pwr_12v ? 'power off' : 'power on'); }
    function toggleNet() { if (cur) cmd(cur.mqtt.net_enabled ? 'net offline' : 'net online'); }
    function toggleMockAck() { if (cur) cmd(cur.mqtt.mock_sync_ack ? 'mock-ack off' : 'mock-ack on'); }
    function toggleFault(f) {
      if (!cur) return;
      const map = { sht30: cur.engine.faults.sht30, ds18b20: cur.engine.faults.ds18b20, fan: cur.engine.faults.hot_fan };
      cmd('fault ' + f + ' ' + (map[f] ? 'off' : 'on'));
    }
    function nudgeTemp(delta) {
      if (!cur) return;
      const next = (cur.engine.t_set + delta).toFixed(1);
      cmd('set ' + next + ' ' + cur.engine.rh_set);
    }
    function applySet() {
      const t = document.getElementById('inTset').value;
      const r = document.getElementById('inRhset').value;
      const m = document.getElementById('inMode').value;
      cmd('mode ' + m.toLowerCase());
      cmd('set ' + t + ' ' + r);
    }

    async function refresh() {
      try {
        const [stRes, pkRes] = await Promise.all([fetch('/sim/state'), fetch('/sim/packets')]);
        cur = await stRes.json();
        const pkts = await pkRes.json();
        const e = cur.engine;

        document.getElementById('metaLine').textContent =
          'MQTT: ' + cur.mqtt.url + ' (' + (cur.mqtt.embedded_broker ? 'Embedded Broker Active' : 'External Broker') +
          ') | Time-Warp: ' + cur.time_warp + 'x | Active Scenario: ' + (cur.active_scenario || 'Manual');

        document.getElementById('tftBoxId').textContent = e.box_id;
        document.getElementById('tftNet').textContent = cur.mqtt.connected ? 'MQTT:OK' : 'OFFLINE';
        document.getElementById('tftNet').style.color = cur.mqtt.connected ? '#4ade80' : '#f87171';
        document.getElementById('tftPwr').textContent = e.pwr_12v ? '12V AC' : 'UPS PIN';
        document.getElementById('tftPwr').style.color = e.pwr_12v ? '#38bdf8' : '#fbbf24';
        document.getElementById('tftMode').textContent = e.mode === 'HYSTERESIS' ? 'HYST' : 'PID';
        document.getElementById('tftScreen').className = e.pwr_12v ? 'tft' : 'tft dimmed';

        document.getElementById('tftTemp').textContent = (e.t_box <= -900 ? 'ERR' : e.t_box.toFixed(2)) + ' °C';
        document.getElementById('tftRh').textContent = (e.rh_box <= -900 ? 'ERR' : e.rh_box.toFixed(1)) + ' %RH';
        document.getElementById('tftSet').textContent = 'Set: ' + e.t_set.toFixed(1) + '°C | ' + e.rh_set.toFixed(0) + '%';
        document.getElementById('tftHot').textContent = 'T_hot: ' + (e.t_hot <= -120 ? 'ERR' : e.t_hot.toFixed(1) + '°C');
        document.getElementById('tftPwm').textContent = 'RPWM: ' + e.rpwm + '/255 | HUM: ' + (e.humidifier ? 'ON' : 'OFF');
        document.getElementById('tftSeq').textContent = 'Seq: #' + e.last_seq + ' (' + e.sim_elapsed_sec + 's)';

        const bar = document.getElementById('tftBar');
        bar.textContent = e.state + (e.alarm_code !== 'NONE' ? ' • ' + e.alarm_code : '');
        if (e.state === 'FAULT_FAILSAFE') { bar.style.background = '#ef4444'; bar.style.color = '#fff'; }
        else if (e.state !== 'NORMAL_CONTROL' || e.alarm_code !== 'NONE') { bar.style.background = '#f59e0b'; bar.style.color = '#111'; }
        else { bar.style.background = '#22c55e'; bar.style.color = '#04130a'; }

        document.getElementById('hashTip').textContent = e.last_hash.slice(0, 16) + '...';
        document.getElementById('unsyncedCnt').textContent = e.unsynced_count;

        if (e.last_seq !== lastQrSeq) {
          lastQrSeq = e.last_seq;
          document.getElementById('qrImg').src = '/sim/qr.svg?seq=' + e.last_seq;
        }

        document.getElementById('btnDoor').textContent = e.door_open ? '🚪 Nắp thùng: ĐANG MỞ' : '🚪 Nắp thùng: ĐÓNG';
        document.getElementById('btnDoor').className = e.door_open ? 'active-fault' : '';
        document.getElementById('btnPwr').textContent = e.pwr_12v ? '🔌 Nguồn 12V: BẬT' : '🔋 Nguồn 12V: MẤT (UPS)';
        document.getElementById('btnPwr').className = e.pwr_12v ? 'active-ok' : 'active-fault';
        document.getElementById('btnNet').textContent = cur.mqtt.net_enabled ? '📡 Wi-Fi MQTT: ONLINE' : '📴 Wi-Fi MQTT: OFFLINE';
        document.getElementById('btnNet').className = cur.mqtt.net_enabled ? 'active-ok' : 'active-fault';
        document.getElementById('btnMockAck').textContent = '🧪 Tự ACK /sync: ' + (cur.mqtt.mock_sync_ack ? 'BẬT' : 'TẮT');
        document.getElementById('btnMockAck').className = cur.mqtt.mock_sync_ack ? 'active-ok' : '';

        document.getElementById('btnSht30').className = e.faults.sht30 ? 'active-fault' : '';
        document.getElementById('btnDs18').className = e.faults.ds18b20 ? 'active-fault' : '';
        document.getElementById('btnFan').className = e.faults.hot_fan ? 'active-fault' : '';

        document.getElementById('pktLog').textContent = pkts.map(p =>
          '[' + p.time.slice(11, 19) + '] ' + p.dir.padEnd(3) + ' ' + p.topic + '\\n  ' + JSON.stringify(p.payload)
        ).join('\\n\\n');
      } catch {}
    }

    setInterval(refresh, 750);
    refresh();
  </script>
</body>
</html>`;
}
