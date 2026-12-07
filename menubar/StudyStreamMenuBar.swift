import Cocoa
import Darwin
import Foundation

// MARK: - Data Models (mirrors extension/shared/core.js)

struct StopwatchState: Codable {
    var running: Bool = false
    var elapsedMs: Double = 0
    var startedAt: Double? = nil
    var dateKey: String = ""
    var autoResetDaily: Bool = true

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        running = (try? c.decodeIfPresent(Bool.self, forKey: .running)) ?? false
        elapsedMs = (try? c.decodeIfPresent(Double.self, forKey: .elapsedMs)) ?? 0
        startedAt = try? c.decodeIfPresent(Double.self, forKey: .startedAt)
        dateKey = (try? c.decodeIfPresent(String.self, forKey: .dateKey)) ?? ""
        autoResetDaily = (try? c.decodeIfPresent(Bool.self, forKey: .autoResetDaily)) ?? true
    }
}

struct PomodoroState: Codable {
    var running: Bool = false
    var phase: String = "focus"
    var focusMinutes: Int = 50
    var breakMinutes: Int = 10
    var longBreakMinutes: Int = 15
    var longBreakEvery: Int = 4
    var cycleCount: Int = 0
    var remainingMs: Double = 50 * 60 * 1000
    var endAt: Double? = nil
    var lastFocusSyncAt: Double? = nil
    var autoCycle: Bool = true
    var showPhaseLabel: Bool = true
    var showTodayTotal: Bool = false
    var completedSessions: Int = 0
    var cycleCompleted: Bool = false

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        running = (try? c.decodeIfPresent(Bool.self, forKey: .running)) ?? false
        phase = (try? c.decodeIfPresent(String.self, forKey: .phase)) ?? "focus"
        focusMinutes = (try? c.decodeIfPresent(Int.self, forKey: .focusMinutes)) ?? 50
        breakMinutes = (try? c.decodeIfPresent(Int.self, forKey: .breakMinutes)) ?? 10
        longBreakMinutes = (try? c.decodeIfPresent(Int.self, forKey: .longBreakMinutes)) ?? 15
        longBreakEvery = (try? c.decodeIfPresent(Int.self, forKey: .longBreakEvery)) ?? 4
        cycleCount = (try? c.decodeIfPresent(Int.self, forKey: .cycleCount)) ?? 0
        remainingMs = (try? c.decodeIfPresent(Double.self, forKey: .remainingMs)) ?? 50 * 60 * 1000
        endAt = try? c.decodeIfPresent(Double.self, forKey: .endAt)
        lastFocusSyncAt = try? c.decodeIfPresent(Double.self, forKey: .lastFocusSyncAt)
        autoCycle = (try? c.decodeIfPresent(Bool.self, forKey: .autoCycle)) ?? true
        showPhaseLabel = (try? c.decodeIfPresent(Bool.self, forKey: .showPhaseLabel)) ?? true
        showTodayTotal = (try? c.decodeIfPresent(Bool.self, forKey: .showTodayTotal)) ?? false
        completedSessions = (try? c.decodeIfPresent(Int.self, forKey: .completedSessions)) ?? 0
        cycleCompleted = (try? c.decodeIfPresent(Bool.self, forKey: .cycleCompleted)) ?? false
    }
}

struct CountdownState: Codable {
    var kind: String = "duration"
    var running: Bool = false
    var durationMs: Double = 30 * 60 * 1000
    var remainingMs: Double = 30 * 60 * 1000
    var endAt: Double? = nil
    var lastFocusSyncAt: Double? = nil
    var completed: Bool = false
    var targetAt: Double? = nil
    var title: String = ""
    var showLabel: Bool = true
    var showTodayTotal: Bool = false
    var countToGoal: Bool = true

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        kind = (try? c.decodeIfPresent(String.self, forKey: .kind)) ?? "duration"
        running = (try? c.decodeIfPresent(Bool.self, forKey: .running)) ?? false
        durationMs = (try? c.decodeIfPresent(Double.self, forKey: .durationMs)) ?? 30 * 60 * 1000
        remainingMs = (try? c.decodeIfPresent(Double.self, forKey: .remainingMs)) ?? durationMs
        endAt = try? c.decodeIfPresent(Double.self, forKey: .endAt)
        lastFocusSyncAt = try? c.decodeIfPresent(Double.self, forKey: .lastFocusSyncAt)
        completed = (try? c.decodeIfPresent(Bool.self, forKey: .completed)) ?? false
        targetAt = try? c.decodeIfPresent(Double.self, forKey: .targetAt)
        title = (try? c.decodeIfPresent(String.self, forKey: .title)) ?? ""
        showLabel = (try? c.decodeIfPresent(Bool.self, forKey: .showLabel)) ?? true
        showTodayTotal = (try? c.decodeIfPresent(Bool.self, forKey: .showTodayTotal)) ?? false
        countToGoal = (try? c.decodeIfPresent(Bool.self, forKey: .countToGoal)) ?? true
    }
}

struct SessionState: Codable {
    var enabled: Bool = true
    var current: Int = 1
    var target: Int = 8

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        enabled = (try? c.decodeIfPresent(Bool.self, forKey: .enabled)) ?? true
        current = (try? c.decodeIfPresent(Int.self, forKey: .current)) ?? 1
        target = (try? c.decodeIfPresent(Int.self, forKey: .target)) ?? 8
    }
}

struct GoalState: Codable {
    var enabled: Bool = true
    var minutes: Int = 480
    var showOnOverlay: Bool = false

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        enabled = (try? c.decodeIfPresent(Bool.self, forKey: .enabled)) ?? true
        minutes = (try? c.decodeIfPresent(Int.self, forKey: .minutes)) ?? 480
        showOnOverlay = (try? c.decodeIfPresent(Bool.self, forKey: .showOnOverlay)) ?? false
    }
}

struct TodayState: Codable {
    var dateKey: String = ""
    var focusMs: Double = 0

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        dateKey = (try? c.decodeIfPresent(String.self, forKey: .dateKey)) ?? ""
        focusMs = (try? c.decodeIfPresent(Double.self, forKey: .focusMs)) ?? 0
    }
}

struct OverlayState: Codable {
    var enabled: Bool = true
    var showSeconds: Bool = true
    var sourceMode: String = "camera"
    var bgPreset: String = "midnight"

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        enabled = (try? c.decodeIfPresent(Bool.self, forKey: .enabled)) ?? true
        showSeconds = (try? c.decodeIfPresent(Bool.self, forKey: .showSeconds)) ?? true
        sourceMode = (try? c.decodeIfPresent(String.self, forKey: .sourceMode)) ?? "camera"
        bgPreset = (try? c.decodeIfPresent(String.self, forKey: .bgPreset)) ?? "midnight"
    }
}

struct TimerState: Codable {
    var mode: String = "stopwatch"
    var stopwatch: StopwatchState = StopwatchState()
    var pomodoro: PomodoroState = PomodoroState()
    var countdown: CountdownState = CountdownState()
    var session: SessionState = SessionState()
    var goal: GoalState = GoalState()
    var today: TodayState = TodayState()
    var overlay: OverlayState = OverlayState()

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        mode = (try? c.decodeIfPresent(String.self, forKey: .mode)) ?? "stopwatch"
        stopwatch = (try? c.decodeIfPresent(StopwatchState.self, forKey: .stopwatch)) ?? StopwatchState()
        pomodoro = (try? c.decodeIfPresent(PomodoroState.self, forKey: .pomodoro)) ?? PomodoroState()
        countdown = (try? c.decodeIfPresent(CountdownState.self, forKey: .countdown)) ?? CountdownState()
        session = (try? c.decodeIfPresent(SessionState.self, forKey: .session)) ?? SessionState()
        goal = (try? c.decodeIfPresent(GoalState.self, forKey: .goal)) ?? GoalState()
        today = (try? c.decodeIfPresent(TodayState.self, forKey: .today)) ?? TodayState()
        overlay = (try? c.decodeIfPresent(OverlayState.self, forKey: .overlay)) ?? OverlayState()
    }
}

struct SyncEnvelope: Codable {
    var state: TimerState
    var sentAt: Double?
}

struct PomodoroProjection {
    var running: Bool
    var phase: String
    var remainingMs: Double
    var sessionCurrent: Int
    var cycleCompleted: Bool
    var focusMsDone: Double
    var liveFocusMs: Double
}

struct CountdownProjection {
    var running: Bool
    var remainingMs: Double
    var completed: Bool
    var focusMsDone: Double
    var liveFocusMs: Double
}

// MARK: - Pure Timer Evaluation (matches extension/shared/core.js)

enum TimerMath {
    static func todayKey(nowMs: Double) -> String {
        let d = Date(timeIntervalSince1970: nowMs / 1000.0)
        let cal = Calendar.current
        let comps = cal.dateComponents([.year, .month, .day], from: d)
        let y = comps.year ?? 2026
        let m = comps.month ?? 1
        let day = comps.day ?? 1
        return String(format: "%04d-%02d-%02d", y, m, day)
    }

    static func phaseDurationMs(_ p: PomodoroState, phase: String) -> Double {
        if phase == "longbreak" { return Double(max(1, p.longBreakMinutes)) * 60_000.0 }
        if phase == "break" { return Double(max(1, p.breakMinutes)) * 60_000.0 }
        return Double(max(1, p.focusMinutes)) * 60_000.0
    }

    static func nextPhase(_ p: PomodoroState, currentPhase: String, cycleCount: Int) -> (phase: String, cycleCount: Int, startedFocus: Int) {
        let every = max(0, p.longBreakEvery)
        if currentPhase == "focus" {
            let nextCycle = cycleCount + 1
            if every > 0 && nextCycle >= every {
                return ("longbreak", 0, 0)
            }
            return ("break", nextCycle, 0)
        }
        return ("focus", cycleCount, 1)
    }

    static func projectPomodoro(_ p: PomodoroState, session: SessionState, nowMs: Double) -> PomodoroProjection {
        let curPhase = (p.phase == "break" || p.phase == "longbreak") ? p.phase : "focus"
        let baseSession = max(1, session.current)
        let target = max(1, session.target)
        let trackTarget = session.enabled

        guard p.running, let endAt = p.endAt else {
            return PomodoroProjection(
                running: false,
                phase: curPhase,
                remainingMs: max(0, p.remainingMs),
                sessionCurrent: baseSession,
                cycleCompleted: p.cycleCompleted,
                focusMsDone: 0,
                liveFocusMs: 0
            )
        }

        let remaining = endAt - nowMs
        if remaining > 0 {
            let liveFocus: Double
            if curPhase == "focus", let syncAt = p.lastFocusSyncAt {
                liveFocus = max(0, nowMs - syncAt)
            } else {
                liveFocus = 0
            }
            return PomodoroProjection(
                running: true,
                phase: curPhase,
                remainingMs: remaining,
                sessionCurrent: baseSession,
                cycleCompleted: false,
                focusMsDone: 0,
                liveFocusMs: liveFocus
            )
        }

        var focusMsDone: Double = 0
        if curPhase == "focus" {
            let anchor = p.lastFocusSyncAt ?? (endAt - phaseDurationMs(p, phase: "focus"))
            focusMsDone += max(0, endAt - anchor)
        }

        let first = nextPhase(p, currentPhase: curPhase, cycleCount: max(0, p.cycleCount))
        let firstDur = phaseDurationMs(p, phase: first.phase)

        if first.startedFocus > 0 && trackTarget && baseSession == target {
            return PomodoroProjection(
                running: false,
                phase: "focus",
                remainingMs: firstDur,
                sessionCurrent: baseSession,
                cycleCompleted: true,
                focusMsDone: focusMsDone,
                liveFocusMs: 0
            )
        }

        if !p.autoCycle {
            return PomodoroProjection(
                running: false,
                phase: first.phase,
                remainingMs: firstDur,
                sessionCurrent: min(99, baseSession + first.startedFocus),
                cycleCompleted: false,
                focusMsDone: focusMsDone,
                liveFocusMs: 0
            )
        }

        var overshoot = -remaining
        var phase = first.phase
        var cycleCount = first.cycleCount
        var simSession = min(99, baseSession + first.startedFocus)

        for _ in 0..<64 {
            let dur = phaseDurationMs(p, phase: phase)
            if overshoot < dur {
                if phase == "focus" { focusMsDone += overshoot }
                return PomodoroProjection(
                    running: true,
                    phase: phase,
                    remainingMs: dur - overshoot,
                    sessionCurrent: simSession,
                    cycleCompleted: false,
                    focusMsDone: focusMsDone,
                    liveFocusMs: 0
                )
            }
            if phase == "focus" { focusMsDone += dur }
            overshoot -= dur
            let nxt = nextPhase(p, currentPhase: phase, cycleCount: cycleCount)
            if nxt.startedFocus > 0 && trackTarget && simSession == target {
                return PomodoroProjection(
                    running: false,
                    phase: "focus",
                    remainingMs: phaseDurationMs(p, phase: "focus"),
                    sessionCurrent: simSession,
                    cycleCompleted: true,
                    focusMsDone: focusMsDone,
                    liveFocusMs: 0
                )
            }
            phase = nxt.phase
            cycleCount = nxt.cycleCount
            if nxt.startedFocus > 0 {
                simSession = min(99, simSession + nxt.startedFocus)
            }
        }

        return PomodoroProjection(
            running: true,
            phase: phase,
            remainingMs: phaseDurationMs(p, phase: phase),
            sessionCurrent: simSession,
            cycleCompleted: false,
            focusMsDone: focusMsDone,
            liveFocusMs: 0
        )
    }

    static func projectCountdown(_ cd: CountdownState, nowMs: Double) -> CountdownProjection {
        if cd.kind == "date" {
            guard let targetAt = cd.targetAt, targetAt > 0 else {
                return CountdownProjection(running: false, remainingMs: 0, completed: false, focusMsDone: 0, liveFocusMs: 0)
            }
            let rem = targetAt - nowMs
            if rem > 0 {
                return CountdownProjection(running: true, remainingMs: rem, completed: false, focusMsDone: 0, liveFocusMs: 0)
            }
            return CountdownProjection(running: false, remainingMs: 0, completed: true, focusMsDone: 0, liveFocusMs: 0)
        }

        guard cd.running, let endAt = cd.endAt else {
            return CountdownProjection(
                running: false,
                remainingMs: max(0, cd.remainingMs),
                completed: cd.completed,
                focusMsDone: 0,
                liveFocusMs: 0
            )
        }

        let rem = endAt - nowMs
        if rem > 0 {
            let liveFocus: Double
            if cd.countToGoal, let syncAt = cd.lastFocusSyncAt {
                liveFocus = max(0, nowMs - syncAt)
            } else {
                liveFocus = 0
            }
            return CountdownProjection(running: true, remainingMs: rem, completed: false, focusMsDone: 0, liveFocusMs: liveFocus)
        }

        var focusDone: Double = 0
        if cd.countToGoal {
            let dur = max(1000.0, cd.durationMs)
            let anchor = cd.lastFocusSyncAt ?? (endAt - dur)
            focusDone = max(0, endAt - anchor)
        }
        return CountdownProjection(running: false, remainingMs: 0, completed: true, focusMsDone: focusDone, liveFocusMs: 0)
    }

    static func stopwatchMs(_ state: TimerState, nowMs: Double) -> Double {
        let sw = state.stopwatch
        let today = todayKey(nowMs: nowMs)
        if sw.autoResetDaily && !sw.dateKey.isEmpty && sw.dateKey != today && !sw.running {
            return 0
        }
        let base = max(0, sw.elapsedMs)
        if sw.running, let startedAt = sw.startedAt {
            return base + max(0, nowMs - startedAt)
        }
        return base
    }

    static func todayTotalMs(_ state: TimerState, nowMs: Double) -> Double {
        let today = todayKey(nowMs: nowMs)
        let storedFocus = (state.today.dateKey == today) ? max(0, state.today.focusMs) : 0
        let proj = projectPomodoro(state.pomodoro, session: state.session, nowMs: nowMs)
        let cdProj = projectCountdown(state.countdown, nowMs: nowMs)
        return stopwatchMs(state, nowMs: nowMs) + storedFocus + proj.focusMsDone + proj.liveFocusMs + cdProj.focusMsDone + cdProj.liveFocusMs
    }

    static func formatCountdown(_ ms: Double, showSeconds: Bool) -> String {
        let totalSec = Int(ceil(max(0, ms) / 1000.0))
        let days = totalSec / 86400
        let hrs = (totalSec % 86400) / 3600
        let mins = (totalSec % 3600) / 60
        let secs = totalSec % 60
        if days > 0 {
            return showSeconds
                ? String(format: "%dd %02d:%02d:%02d", days, hrs, mins, secs)
                : String(format: "%dd %dh %02dm", days, hrs, mins)
        }
        if hrs > 0 {
            return showSeconds ? String(format: "%d:%02d:%02d", hrs, mins, secs) : String(format: "%dh %02dm", hrs, mins)
        }
        return showSeconds ? String(format: "%02d:%02d", mins, secs) : String(format: "%02dm", mins)
    }

    static func formatStopwatch(_ ms: Double, showSeconds: Bool) -> String {
        let totalSec = Int(floor(max(0, ms) / 1000.0))
        let hrs = totalSec / 3600
        let mins = (totalSec % 3600) / 60
        let secs = totalSec % 60
        return showSeconds ? String(format: "%d:%02d:%02d", hrs, mins, secs) : String(format: "%dh %02dm", hrs, mins)
    }

    static func formatHuman(_ ms: Double) -> String {
        let totalMin = Int(floor(max(0, ms) / 60_000.0))
        let hrs = totalMin / 60
        let mins = totalMin % 60
        if hrs == 0 { return "\(mins)m" }
        if mins == 0 { return "\(hrs)h" }
        return "\(hrs)h \(mins)m"
    }

    static func formatGoal(_ mins: Int) -> String {
        let h = Double(max(1, mins)) / 60.0
        if h.rounded() == h { return "\(Int(h))h" }
        return String(format: "%.1fh", h)
    }

    static func phaseName(_ phase: String) -> String {
        if phase == "longbreak" { return "Long Break" }
        if phase == "break" { return "Break" }
        return "Focus"
    }
}

// MARK: - Loopback-Only Lightweight HTTP Bridge (127.0.0.1:47831)

final class LoopbackServer: @unchecked Sendable {
    private let port: UInt16
    private let onStateData: @Sendable (Data) -> Void
    private let queue = DispatchQueue(label: "com.studystream.timer.menubar.http", qos: .utility)
    private var listenFD: Int32 = -1
    private var running = false

    init(port: UInt16, onStateData: @escaping @Sendable (Data) -> Void) {
        self.port = port
        self.onStateData = onStateData
    }

    func start() {
        queue.async { [weak self] in
            self?.runLoop()
        }
    }

    func stop() {
        running = false
        if listenFD >= 0 {
            Darwin.close(listenFD)
            listenFD = -1
        }
    }

    private func runLoop() {
        var boundFD: Int32 = -1
        for attempt in 0..<8 {
            let fd = Darwin.socket(AF_INET, SOCK_STREAM, 0)
            guard fd >= 0 else { return }

            var yes: Int32 = 1
            setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &yes, socklen_t(MemoryLayout<Int32>.size))
            setsockopt(fd, SOL_SOCKET, SO_REUSEPORT, &yes, socklen_t(MemoryLayout<Int32>.size))

            var addr = sockaddr_in()
            addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
            addr.sin_family = sa_family_t(AF_INET)
            addr.sin_port = port.bigEndian
            addr.sin_addr = in_addr(s_addr: UInt32(0x7F000001).bigEndian) // 127.0.0.1 ONLY

            let bindOk = withUnsafePointer(to: &addr) { ptr in
                ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sa in
                    Darwin.bind(fd, sa, socklen_t(MemoryLayout<sockaddr_in>.size))
                }
            }
            if bindOk == 0 && Darwin.listen(fd, 16) == 0 {
                boundFD = fd
                break
            }
            Darwin.close(fd)
            if attempt < 7 {
                Thread.sleep(forTimeInterval: 0.15)
            }
        }
        guard boundFD >= 0 else { return }
        let fd = boundFD

        listenFD = fd
        running = true

        while running {
            var clientAddr = sockaddr()
            var clientLen = socklen_t(MemoryLayout<sockaddr>.size)
            let clientFD = Darwin.accept(fd, &clientAddr, &clientLen)
            if clientFD < 0 {
                if !running { break }
                continue
            }
            handleClient(clientFD)
        }
    }

    private func handleClient(_ fd: Int32) {
        defer { Darwin.close(fd) }

        var tv = timeval(tv_sec: 1, tv_usec: 0)
        setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &tv, socklen_t(MemoryLayout<timeval>.size))

        var buffer = Data()
        var chunk = [UInt8](repeating: 0, count: 4096)
        let headerSep = Data([13, 10, 13, 10]) // \r\n\r\n
        var headerEnd: Int? = nil
        var contentLength = 0

        while buffer.count < 65_536 {
            let n = Darwin.read(fd, &chunk, chunk.count)
            if n <= 0 { break }
            buffer.append(chunk, count: n)

            if headerEnd == nil, let range = buffer.range(of: headerSep) {
                headerEnd = range.upperBound
                if let headerStr = String(data: buffer.subdata(in: 0..<range.lowerBound), encoding: .utf8) {
                    for line in headerStr.split(separator: "\r\n") {
                        let lower = line.lowercased()
                        if lower.hasPrefix("content-length:") {
                            let val = line.dropFirst("content-length:".count).trimmingCharacters(in: .whitespaces)
                            contentLength = max(0, min(65_536, Int(val) ?? 0))
                        }
                    }
                }
            }

            if let end = headerEnd, buffer.count >= end + contentLength {
                break
            }
        }

        guard let end = headerEnd,
              let headerStr = String(data: buffer.subdata(in: 0..<end), encoding: .utf8) else {
            sendResponse(fd, status: "400 Bad Request", body: "{\"ok\":false}")
            return
        }

        let firstLine = headerStr.split(separator: "\r\n").first.map(String.init) ?? ""
        let parts = firstLine.split(separator: " ")
        let method = parts.count > 0 ? String(parts[0]).uppercased() : ""
        let path = parts.count > 1 ? String(parts[1]) : ""

        if method == "OPTIONS" {
            let resp = "HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nConnection: close\r\n\r\n"
            writeAll(fd, resp)
            return
        }

        if method == "GET" && (path == "/health" || path == "/") {
            sendResponse(fd, status: "200 OK", body: "{\"ok\":true,\"app\":\"StudyStreamMenuBar\"}")
            return
        }

        if method == "POST" && path == "/state" {
            let bodyEnd = min(buffer.count, end + contentLength)
            let body = buffer.subdata(in: end..<bodyEnd)
            if !body.isEmpty {
                onStateData(body)
                sendResponse(fd, status: "200 OK", body: "{\"ok\":true}")
                return
            }
            sendResponse(fd, status: "400 Bad Request", body: "{\"ok\":false,\"error\":\"empty\"}")
            return
        }

        sendResponse(fd, status: "404 Not Found", body: "{\"ok\":false}")
    }

    private func sendResponse(_ fd: Int32, status: String, body: String) {
        let bodyData = Data(body.utf8)
        let header = "HTTP/1.1 \(status)\r\nContent-Type: application/json\r\nContent-Length: \(bodyData.count)\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Private-Network: true\r\nConnection: close\r\n\r\n"
        writeAll(fd, header)
        writeAll(fd, body)
    }

    private func writeAll(_ fd: Int32, _ str: String) {
        let bytes = Array(str.utf8)
        bytes.withUnsafeBufferPointer { buf in
            guard let base = buf.baseAddress else { return }
            var sent = 0
            while sent < bytes.count {
                let w = Darwin.write(fd, base.advanced(by: sent), bytes.count - sent)
                if w <= 0 { break }
                sent += w
            }
        }
    }
}

// MARK: - LaunchAgent Helper

enum LaunchAtLogin {
    static let label = "com.studystream.timer.menubar"

    static var plistURL: URL {
        FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/LaunchAgents/\(label).plist")
    }

    static var isEnabled: Bool {
        FileManager.default.fileExists(atPath: plistURL.path)
    }

    static func setEnabled(_ enabled: Bool) {
        let fm = FileManager.default
        if !enabled {
            try? fm.removeItem(at: plistURL)
            return
        }
        guard let execPath = Bundle.main.executablePath else { return }
        let dir = plistURL.deletingLastPathComponent()
        try? fm.createDirectory(at: dir, withIntermediateDirectories: true)

        let plist: [String: Any] = [
            "Label": label,
            "ProgramArguments": [execPath],
            "RunAtLoad": true,
            "KeepAlive": ["Crashed": true]
        ]
        if let data = try? PropertyListSerialization.data(fromPropertyList: plist, format: .xml, options: 0) {
            try? data.write(to: plistURL, options: .atomic)
        }
    }
}

// MARK: - App Delegate

@MainActor
final class MenuBarAppDelegate: NSObject, NSApplicationDelegate {
    private var statusItem: NSStatusItem!
    private var server: LoopbackServer?
    private var tickTimer: Timer?
    private var currentState: TimerState?
    private var hasReceivedSync = false

    private var statusLineItem = NSMenuItem(title: "Waiting for StudyStream Chrome extension…", action: nil, keyEquivalent: "")
    private var todayLineItem = NSMenuItem(title: "Open StudyStream Timer in Chrome to sync", action: nil, keyEquivalent: "")
    private var feedLineItem = NSMenuItem(title: "", action: nil, keyEquivalent: "")
    private var launchLoginItem = NSMenuItem(title: "Launch at Login", action: #selector(toggleLaunchAtLogin), keyEquivalent: "")

    private let stateCacheURL: URL = {
        let dir = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent("Library/Application Support/StudyStreamTimer", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("last_state.json")
    }()

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Prevent duplicate menu bar icons
        if let bundleID = Bundle.main.bundleIdentifier {
            let myPID = ProcessInfo.processInfo.processIdentifier
            let replaceExisting = CommandLine.arguments.contains("--replace")
            let others = NSRunningApplication.runningApplications(withBundleIdentifier: bundleID)
                .filter { $0.processIdentifier != myPID }
            if !others.isEmpty {
                if replaceExisting {
                    for app in others { app.terminate() }
                    Thread.sleep(forTimeInterval: 0.25)
                } else {
                    NSApp.terminate(nil)
                    return
                }
            }
        }

        if CommandLine.arguments.contains("--enable-login") {
            LaunchAtLogin.setEnabled(true)
        }

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        statusItem.autosaveName = "StudyStreamTimerMenuBar"
        statusItem.isVisible = true
        setupMenu()
        loadCachedState()
        updateUI()

        let srv = LoopbackServer(port: 47831) { [weak self] data in
            self?.handleIncomingData(data)
        }
        server = srv
        srv.start()
    }

    func applicationWillTerminate(_ notification: Notification) {
        tickTimer?.invalidate()
        server?.stop()
    }

    private func setupMenu() {
        let menu = NSMenu()
        statusLineItem.isEnabled = false
        todayLineItem.isEnabled = false
        feedLineItem.isEnabled = false
        feedLineItem.isHidden = true

        menu.addItem(statusLineItem)
        menu.addItem(todayLineItem)
        menu.addItem(feedLineItem)
        menu.addItem(.separator())

        let openChrome = NSMenuItem(title: "Open StudyStream in Chrome", action: #selector(openStudyStream), keyEquivalent: "o")
        openChrome.target = self
        menu.addItem(openChrome)

        launchLoginItem.target = self
        launchLoginItem.state = LaunchAtLogin.isEnabled ? .on : .off
        menu.addItem(launchLoginItem)

        menu.addItem(.separator())

        let quitItem = NSMenuItem(title: "Quit StudyStream MenuBar", action: #selector(quitApp), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)

        statusItem.menu = menu
    }

    private func loadCachedState() {
        guard let data = try? Data(contentsOf: stateCacheURL) else { return }
        let decoder = JSONDecoder()
        if let env = try? decoder.decode(SyncEnvelope.self, from: data) {
            if let sentAt = env.sentAt {
                let nowMs = Date().timeIntervalSince1970 * 1000.0
                if TimerMath.todayKey(nowMs: sentAt) != TimerMath.todayKey(nowMs: nowMs) {
                    return
                }
            }
            currentState = env.state
            hasReceivedSync = true
            return
        }
        if let direct = try? decoder.decode(TimerState.self, from: data) {
            currentState = direct
            hasReceivedSync = true
        }
    }

    private nonisolated func decodeState(from data: Data) -> TimerState? {
        let decoder = JSONDecoder()
        if let env = try? decoder.decode(SyncEnvelope.self, from: data) {
            return env.state
        }
        if let direct = try? decoder.decode(TimerState.self, from: data) {
            return direct
        }
        return nil
    }

    private nonisolated func handleIncomingData(_ data: Data) {
        guard let decoded = decodeState(from: data) else { return }
        Task { @MainActor [weak self] in
            guard let self else { return }
            self.currentState = decoded
            self.hasReceivedSync = true
            try? data.write(to: self.stateCacheURL, options: .atomic)
            self.updateUI()
        }
    }

    private func syncTickTimer() {
        tickTimer?.invalidate()
        tickTimer = nil
        guard let state = currentState else { return }
        let nowMs = Date().timeIntervalSince1970 * 1000.0
        let isRunning: Bool
        if state.mode == "pomodoro" {
            isRunning = TimerMath.projectPomodoro(state.pomodoro, session: state.session, nowMs: nowMs).running
        } else if state.mode == "countdown" {
            isRunning = TimerMath.projectCountdown(state.countdown, nowMs: nowMs).running
        } else {
            isRunning = state.stopwatch.running
        }
        guard isRunning else { return }

        // Fire aligned to each second boundary on .common RunLoop mode so it ticks even while menus are open
        let msUntilNextSec = max(0.08, (1000.0 - nowMs.truncatingRemainder(dividingBy: 1000.0) + 15.0) / 1000.0)
        let timer = Timer(timeInterval: msUntilNextSec, repeats: false) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.updateUI()
            }
        }
        RunLoop.main.add(timer, forMode: .common)
        tickTimer = timer
    }

    private func setStatusDisplay(symbol: String, text: String, dimmed: Bool = false) {
        guard let button = statusItem.button else { return }
        if let img = NSImage(systemSymbolName: symbol, accessibilityDescription: "StudyStream Timer") {
            let cfg = NSImage.SymbolConfiguration(pointSize: 12.5, weight: .medium)
            let styled = img.withSymbolConfiguration(cfg) ?? img
            styled.isTemplate = true
            button.image = styled
            button.imagePosition = .imageLeading
        }
        let font = NSFont.monospacedDigitSystemFont(ofSize: 12.5, weight: .medium)
        let color: NSColor = dimmed ? .secondaryLabelColor : .labelColor
        button.attributedTitle = NSAttributedString(
            string: " \(text)",
            attributes: [.font: font, .foregroundColor: color]
        )
    }

    private func updateUI() {
        guard let state = currentState, hasReceivedSync else {
            setStatusDisplay(symbol: "timer", text: "--:--", dimmed: true)
            statusLineItem.title = "Waiting for Chrome extension sync…"
            todayLineItem.title = "Open StudyStream Timer popup once to connect"
            feedLineItem.isHidden = true
            return
        }

        let nowMs = Date().timeIntervalSince1970 * 1000.0
        let showSec = state.overlay.showSeconds
        let sessTarget = max(1, state.session.target)

        if state.mode == "pomodoro" {
            let proj = TimerMath.projectPomodoro(state.pomodoro, session: state.session, nowMs: nowMs)
            let timeStr = TimerMath.formatCountdown(proj.remainingMs, showSeconds: showSec)
            let sessSuffix = state.session.enabled ? " · \(proj.sessionCurrent)/\(sessTarget)" : ""
            let phaseTitle = TimerMath.phaseName(proj.phase)

            if proj.cycleCompleted {
                setStatusDisplay(symbol: "checkmark.circle.fill", text: "Done\(sessSuffix)", dimmed: false)
                statusLineItem.title = "Pomodoro · All \(sessTarget)/\(sessTarget) cycles complete!"
            } else if proj.running {
                let sym = proj.phase == "longbreak"
                    ? "leaf.fill"
                    : (proj.phase == "break" ? "cup.and.saucer.fill" : "timer")
                setStatusDisplay(symbol: sym, text: "\(timeStr)\(sessSuffix)", dimmed: false)
                statusLineItem.title = "Pomodoro · \(phaseTitle)\(sessSuffix) (Running)"
            } else {
                setStatusDisplay(symbol: "pause.circle", text: "\(timeStr)\(sessSuffix)", dimmed: true)
                statusLineItem.title = "Pomodoro · \(phaseTitle)\(sessSuffix) (Paused)"
            }
        } else if state.mode == "countdown" {
            let proj = TimerMath.projectCountdown(state.countdown, nowMs: nowMs)
            let timeStr = TimerMath.formatCountdown(proj.remainingMs, showSeconds: showSec)
            let rawTitle = state.countdown.title.trimmingCharacters(in: .whitespacesAndNewlines)
            let labelPrefix = rawTitle.isEmpty ? "Countdown" : rawTitle
            if proj.completed {
                setStatusDisplay(symbol: "checkmark.circle.fill", text: "Done", dimmed: false)
                statusLineItem.title = "\(labelPrefix) · Complete!"
            } else if proj.running {
                setStatusDisplay(symbol: "hourglass", text: timeStr, dimmed: false)
                let kindTag = state.countdown.kind == "date" ? "Live" : "Running"
                statusLineItem.title = "\(labelPrefix) (\(kindTag))"
            } else {
                setStatusDisplay(symbol: "pause.circle", text: timeStr, dimmed: true)
                statusLineItem.title = "\(labelPrefix) (Paused)"
            }
        } else {
            let elapsed = TimerMath.stopwatchMs(state, nowMs: nowMs)
            let timeStr = TimerMath.formatStopwatch(elapsed, showSeconds: showSec)
            let sessSuffix = state.session.enabled ? " · \(state.session.current)/\(sessTarget)" : ""
            if state.stopwatch.running {
                setStatusDisplay(symbol: "stopwatch.fill", text: "\(timeStr)\(sessSuffix)", dimmed: false)
                statusLineItem.title = "Stopwatch\(sessSuffix) (Running)"
            } else {
                setStatusDisplay(symbol: "pause.circle", text: "\(timeStr)\(sessSuffix)", dimmed: true)
                statusLineItem.title = "Stopwatch\(sessSuffix) (Paused)"
            }
        }

        let totalMs = TimerMath.todayTotalMs(state, nowMs: nowMs)
        let goalMs = Double(max(1, state.goal.minutes)) * 60_000.0
        let pct = min(999, Int((totalMs / goalMs * 100.0).rounded()))
        todayLineItem.title = "Today: \(TimerMath.formatHuman(totalMs)) / \(TimerMath.formatGoal(state.goal.minutes)) (\(pct)%)"

        let feedText = state.overlay.sourceMode == "photo" ? "Photo Only (No Video)" : "Live Camera"
        feedLineItem.title = "Feed: \(feedText) · Overlay \(state.overlay.enabled ? "ON" : "OFF")"
        feedLineItem.isHidden = false

        syncTickTimer()
    }

    @objc private func openStudyStream() {
        let script = """
        tell application "Google Chrome"
            activate
            repeat with w in windows
                set tabIdx to 0
                repeat with t in tabs of w
                    set tabIdx to tabIdx + 1
                    if URL of t contains "studystream" then
                        set active tab index of w to tabIdx
                        set index of w to 1
                        return
                    end if
                end repeat
            end repeat
        end tell
        """
        if let appleScript = NSAppleScript(source: script) {
            var err: NSDictionary?
            appleScript.executeAndReturnError(&err)
        } else if let url = URL(string: "https://app.studystream.live") {
            NSWorkspace.shared.open(url)
        }
    }

    @objc private func toggleLaunchAtLogin() {
        let next = !LaunchAtLogin.isEnabled
        LaunchAtLogin.setEnabled(next)
        launchLoginItem.state = next ? .on : .off
    }

    @objc private func quitApp() {
        NSApp.terminate(nil)
    }
}

// MARK: - Entrypoint

MainActor.assumeIsolated {
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    let delegate = MenuBarAppDelegate()
    app.delegate = delegate
    app.run()
}
