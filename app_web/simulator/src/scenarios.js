/**
 * 8 Standardized Fault-Injection & Verification Scenarios per 03_SIMULATOR_CONTRACT.md
 * Timeline steps are defined in simulated seconds relative to scenario start.
 */
export const SCENARIOS = {
  SCEN_01: {
    id: "SCEN_01",
    name: "Vận hành chuẩn & Đổi PID ↔ HYSTERESIS",
    durationSec: 120,
    steps: [
      {
        atSec: 0,
        note: "Khởi chạy chế độ PID kéo nhiệt về 15.0°C, độ ẩm 65.0%",
        run: (ctrl) => {
          ctrl.clearAllFaults();
          ctrl.setNetOnline(true);
          ctrl.applyConfig({ t_set: 15.0, rh_set: 65.0, mode: "PID" }, "LOCAL_BTN");
        },
      },
      {
        atSec: 60,
        note: "Chuyển chế độ sang HYSTERESIS (±0.5°C)",
        run: (ctrl) => ctrl.applyConfig({ mode: "HYSTERESIS" }, "WEB_CMD"),
      },
    ],
  },

  SCEN_02: {
    id: "SCEN_02",
    name: "Mở nắp thùng quá lâu (> 35s) -> DOOR_OPEN_HOLD & Hạ tải",
    durationSec: 60,
    steps: [
      {
        atSec: 0,
        note: "Ổn định hệ thống ở NORMAL_CONTROL",
        run: (ctrl) => {
          ctrl.clearAllFaults();
          ctrl.setDoor(false);
        },
      },
      {
        atSec: 10,
        note: "Mở nắp thùng (3s -> DOOR_OPEN_HOLD, 10s -> DOOR_OPEN_TOO_LONG, 30s -> hạ RPWM <= 80)",
        run: (ctrl) => ctrl.setDoor(true),
      },
      {
        atSec: 46,
        note: "Đóng nắp thùng -> hồi phục NORMAL_CONTROL",
        run: (ctrl) => ctrl.setDoor(false),
      },
    ],
  },

  SCEN_03: {
    id: "SCEN_03",
    name: "Rút nguồn 12V -> UPS_BATTERY_MODE & Giãn MQTT 10s",
    durationSec: 50,
    steps: [
      {
        atSec: 0,
        note: "Đang chạy nguồn lưới 12V bình thường",
        run: (ctrl) => {
          ctrl.clearAllFaults();
          ctrl.setPower12v(true);
        },
      },
      {
        atSec: 10,
        note: "Rút nguồn tổ ong 12V -> chuyển sang pin UPS IP5306, ngắt tải công suất",
        run: (ctrl) => ctrl.setPower12v(false),
      },
      {
        atSec: 40,
        note: "Cấp lại nguồn 12V -> Soft-start tải công suất",
        run: (ctrl) => ctrl.setPower12v(true),
      },
    ],
  },

  SCEN_04: {
    id: "SCEN_04",
    name: "Đứt dây / Lỗi I2C cảm biến buồng lạnh SHT30",
    durationSec: 25,
    steps: [
      {
        atSec: 0,
        note: "Cảm biến hoạt động bình thường",
        run: (ctrl) => ctrl.clearAllFaults(),
      },
      {
        atSec: 5,
        note: "Tiêm lỗi mất kết nối SHT30 -> sau 3 chu kỳ khóa cứng FAULT_FAILSAFE (ERR_SHT30_LOST)",
        run: (ctrl) => ctrl.setFault("sht30", true),
      },
      {
        atSec: 15,
        note: "Cắm lại SHT30 -> chờ 5 chu kỳ đọc tốt liên tiếp để thoát FAULT_FAILSAFE",
        run: (ctrl) => ctrl.setFault("sht30", false),
      },
    ],
  },

  SCEN_05: {
    id: "SCEN_05",
    name: "Đứt dây đầu dò mặt nóng DS18B20 (-127.0°C)",
    durationSec: 25,
    steps: [
      {
        atSec: 0,
        note: "Cảm biến hoạt động bình thường",
        run: (ctrl) => ctrl.clearAllFaults(),
      },
      {
        atSec: 5,
        note: "Tiêm lỗi đứt dây DS18B20 -> sau 3 chu kỳ khóa cứng FAULT_FAILSAFE (ERR_DS18B20_LOST)",
        run: (ctrl) => ctrl.setFault("ds18b20", true),
      },
      {
        atSec: 15,
        note: "Khôi phục DS18B20 -> chờ 5 chu kỳ hợp lệ để tự hồi phục",
        run: (ctrl) => ctrl.setFault("ds18b20", false),
      },
    ],
  },

  SCEN_06: {
    id: "SCEN_06",
    name: "Kẹt quạt tản nhiệt gây Quá nhiệt mặt nóng (>= 65°C)",
    durationSec: 85,
    steps: [
      {
        atSec: 0,
        note: "Đặt T_set = 8.0°C để sò chạy 100% công suất rồi làm kẹt quạt mặt nóng",
        run: (ctrl) => {
          ctrl.clearAllFaults();
          ctrl.applyConfig({ t_set: 8.0, mode: "PID" }, "LOCAL_BTN");
          ctrl.setFault("fan", true);
        },
      },
      {
        atSec: 50,
        note: "Sửa lại quạt mặt nóng -> chờ T_hot hạ xuống <= 50.0°C mới mở khóa Peltier",
        run: (ctrl) => ctrl.setFault("fan", false),
      },
    ],
  },

  SCEN_07: {
    id: "SCEN_07",
    name: "Mất mạng Wi-Fi + Mở nắp lúc Offline -> Đồng bộ bù /sync",
    durationSec: 55,
    steps: [
      {
        atSec: 0,
        note: "Đang kết nối MQTT Online",
        run: (ctrl) => {
          ctrl.clearAllFaults();
          ctrl.setNetOnline(true);
        },
      },
      {
        atSec: 6,
        note: "Mất kết nối Wi-Fi/MQTT -> chuyển sang ghi đệm LittleFS JSONL cục bộ",
        run: (ctrl) => ctrl.setNetOnline(false),
      },
      {
        atSec: 14,
        note: "Mở nắp thùng trái phép trong lúc đang mất mạng!",
        run: (ctrl) => ctrl.setDoor(true),
      },
      {
        atSec: 26,
        note: "Đóng nắp thùng (vẫn đang Offline)",
        run: (ctrl) => ctrl.setDoor(false),
      },
      {
        atSec: 36,
        note: "Có Wi-Fi trở lại -> tự động đẩy các lô /sync (10 bản ghi/gói) lên Backend",
        run: (ctrl) => ctrl.setNetOnline(true),
      },
    ],
  },

  SCEN_08: {
    id: "SCEN_08",
    name: "Sinh chuỗi Hash >= 65 bản ghi & Kiểm định phát hiện sửa trộm DB",
    durationSec: 140,
    steps: [
      {
        atSec: 0,
        note: "Sinh liên tục >= 65 bản ghi hợp lệ để đủ >= 2 lô neo Blockchain",
        run: (ctrl) => {
          ctrl.clearAllFaults();
          ctrl.setNetOnline(true);
        },
      },
      {
        atSec: 135,
        note: "Gọi kiểm thử Tamper (qua Backend API nếu có, hoặc kiểm chứng trực tiếp chuỗi Hash)",
        run: (ctrl) => ctrl.runTamperAuditCheck(),
      },
    ],
  },
};
