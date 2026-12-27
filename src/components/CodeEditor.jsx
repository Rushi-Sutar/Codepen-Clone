import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Editor } from "@monaco-editor/react";
import { FaCss3Alt, FaHtml5 } from "react-icons/fa";
import { IoLogoJavascript } from "react-icons/io5";
import { FaGithub } from "react-icons/fa6";
import {
  Play,
  RotateCcw,
  Code2,
  Monitor,
  Smartphone,
  Tablet,
  Maximize2,
  Minimize2,
  Download,
  Save,
  Terminal,
  ChevronDown,
  Circle,
  Check,
  Pause,
  Command,
  X,
  ExternalLink,
} from "lucide-react";

const INITIAL_HTML = `<!-- Build something beautiful -->
<div class="container">
  <span class="eyebrow">CREATIVE PLAYGROUND</span>
  <h1>Hello, <span>World.</span></h1>
  <p>Write code. See ideas come to life.</p>
  <button class="explore-btn">Explore more ↗</button>
</div>`;

const INITIAL_CSS = `* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: Arial, sans-serif;
  background: #f1eee7;
  color: #20231f;
  min-height: 100vh;
  display: grid;
  place-items: center;
}

.container {
  text-align: center;
  padding: 40px 20px;
}

.eyebrow {
  color: #8a897e;
  font-size: 11px;
  letter-spacing: 4px;
}

h1 {
  font-size: clamp(42px, 8vw, 80px);
  margin: 24px 0;
  letter-spacing: -4px;
}

h1 span {
  color: #b45d3e;
}

p {
  color: #77786f;
  font-size: 15px;
}

.explore-btn {
  margin-top: 32px;
  padding: 14px 26px;
  border: none;
  background: #293e32;
  color: #f1eee7;
  border-radius: 2px;
  cursor: pointer;
  font-weight: 600;
  transition: transform 0.3s ease;
}

.explore-btn:hover {
  transform: translateY(-4px);
}`;

const INITIAL_JS = `const button = document.querySelector(".explore-btn");

button.addEventListener("click", () => {
  button.textContent = "You clicked it! ✓";
  console.log("Button interaction completed.");
});`;

const STORAGE_KEY = "codespace-workspace-v2";

const EDITORS = [
  {
    id: "html",
    label: "HTML",
    language: "html",
    extension: "html",
    icon: FaHtml5,
    color: "#D97850",
  },
  {
    id: "css",
    label: "CSS",
    language: "css",
    extension: "css",
    icon: FaCss3Alt,
    color: "#6D9CB2",
  },
  {
    id: "js",
    label: "JavaScript",
    language: "javascript",
    extension: "js",
    icon: IoLogoJavascript,
    color: "#C7A94C",
  },
];

const DEVICES = [
  { id: "desktop", label: "Desktop", icon: Monitor, width: "100%" },
  { id: "tablet", label: "Tablet", icon: Tablet, width: "768px" },
  { id: "mobile", label: "Mobile", icon: Smartphone, width: "375px" },
];

const DEFAULT_CODE = {
  html: INITIAL_HTML,
  css: INITIAL_CSS,
  js: INITIAL_JS,
};

function readSavedCode() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...DEFAULT_CODE, ...JSON.parse(saved) } : DEFAULT_CODE;
  } catch {
    return DEFAULT_CODE;
  }
}

function CodeEditor() {
  const [code, setCode] = useState(readSavedCode);
  const [activeTab, setActiveTab] = useState("html");
  const [device, setDevice] = useState("desktop");
  const [previewDoc, setPreviewDoc] = useState("");
  const [autoRun, setAutoRun] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSaved, setIsSaved] = useState(true);
  const [showConsole, setShowConsole] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState([]);
  const [lastRun, setLastRun] = useState(null);

  const iframeRef = useRef(null);
  const previewTimer = useRef(null);
  const runTimer = useRef(null);

  const updateCode = (id, value) => {
    setCode((previous) => ({
      ...previous,
      [id]: value,
    }));
    setIsSaved(false);
  };

  const generatedDocument = useMemo(() => {
    // Prevent user JavaScript from closing the generated script element.
    const safeJs = code.js.replace(/<\/script/gi, "<\\/script");

    const bridge = `
      const sendToParent = (type, args) => {
        try {
          window.parent.postMessage({
            source: "codespace-preview",
            type,
            args
          }, "*");
        } catch {}
      };

      ["log", "warn", "error", "info"].forEach((method) => {
        const original = console[method].bind(console);

        console[method] = (...args) => {
          original(...args);

          sendToParent(method, args.map((arg) => {
            if (typeof arg === "string") return arg;

            try {
              return JSON.stringify(arg, null, 2);
            } catch {
              return String(arg);
            }
          }));
        };
      });

      window.addEventListener("error", (event) => {
        sendToParent("error", [event.message]);
      });

      window.addEventListener("unhandledrejection", (event) => {
        sendToParent("error", [String(event.reason)]);
      });
    `;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>${code.css}</style>
</head>
<body>
  ${code.html}
  <script>
    ${bridge}
    try {
      ${safeJs}
    } catch (error) {
      console.error(error);
    }
  <\/script>
</body>
</html>`;
  }, [code]);

  // Live preview with debounce.
  useEffect(() => {
    if (!autoRun) return;

    clearTimeout(previewTimer.current);

    previewTimer.current = setTimeout(() => {
      setPreviewDoc(generatedDocument);
    }, 500);

    return () => clearTimeout(previewTimer.current);
  }, [generatedDocument, autoRun]);

  // Autosave to localStorage.
  useEffect(() => {
    const timeout = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(code));
        setIsSaved(true);
      } catch {
        setIsSaved(false);
      }
    }, 700);

    return () => clearTimeout(timeout);
  }, [code]);

  const runCode = useCallback(() => {
    clearTimeout(previewTimer.current);

    setConsoleLogs([]);
    setPreviewDoc(generatedDocument);
    setLastRun(new Date());
    setIsRunning(true);

    clearTimeout(runTimer.current);
    runTimer.current = setTimeout(() => {
      setIsRunning(false);
    }, 500);
  }, [generatedDocument]);

  const resetCode = () => {
    const confirmed = window.confirm("Reset all editors to the starter code?");

    if (!confirmed) return;

    setCode(DEFAULT_CODE);
    setActiveTab("html");
    setConsoleLogs([]);
    setPreviewDoc("");
    setIsSaved(false);
  };

  const downloadHTML = () => {
    const blob = new Blob([generatedDocument], {
      type: "text/html;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "codespace-project.html";
    link.click();

    URL.revokeObjectURL(url);
  };

  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(code));
      setIsSaved(true);
    } catch {
      setIsSaved(false);
    }
  };

  // Receive logs from the sandboxed preview.
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.source !== iframeRef.current?.contentWindow) return;

      const data = event.data;

      if (data?.source !== "codespace-preview") return;

      setConsoleLogs((previous) => [
        ...previous.slice(-99),
        {
          type: data.type,
          message: (data.args || []).join(" "),
          time: new Date().toLocaleTimeString(),
        },
      ]);
    };

    window.addEventListener("message", handleMessage);

    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Keyboard shortcuts.
  useEffect(() => {
    const handleKeyDown = (event) => {
      const modifier = event.ctrlKey || event.metaKey;

      if (modifier && event.key === "Enter") {
        event.preventDefault();
        runCode();
      }

      if (modifier && event.key.toLowerCase() === "s") {
        event.preventDefault();
        handleSave();
      }

      if (modifier && event.shiftKey && event.key.toLowerCase() === "r") {
        event.preventDefault();
        resetCode();
      }

      if (event.key === "Escape") {
        setIsFullscreen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [runCode, code]);

  useEffect(() => {
    return () => {
      clearTimeout(previewTimer.current);
      clearTimeout(runTimer.current);
    };
  }, []);

  const activeEditor = EDITORS.find((item) => item.id === activeTab);
  const selectedDevice = DEVICES.find((item) => item.id === device);

  const editorOptions = {
    minimap: { enabled: false },
    fontSize: 13,
    lineHeight: 23,
    fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
    fontLigatures: true,
    scrollBeyondLastLine: false,
    automaticLayout: true,
    padding: { top: 18, bottom: 18 },
    roundedSelection: true,
    cursorBlinking: "smooth",
    smoothScrolling: true,
    wordWrap: "on",
    folding: true,
    renderLineHighlight: "gutter",
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    scrollbar: {
      verticalScrollbarSize: 5,
      horizontalScrollbarSize: 5,
    },
  };

  return (
    <main className="studio min-h-screen bg-[#e9e6de] text-[#252820] selection:bg-[#c8d0bd]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@500;600&display=swap');

        .studio {
          font-family: 'DM Sans', sans-serif;
        }

        .studio-mono {
          font-family: 'DM Mono', monospace;
        }

        .studio-serif {
          font-family: 'Playfair Display', serif;
        }

        .editor-panel .monaco-editor,
        .editor-panel .monaco-editor-background,
        .editor-panel .monaco-editor .margin {
          background-color: #20231f !important;
        }

        .editor-panel .monaco-editor .line-numbers {
          color: #696d63 !important;
        }

        .editor-panel .monaco-editor .current-line {
          border-color: #343a31 !important;
        }

        .preview-frame {
          transition: width .45s cubic-bezier(.2,.8,.2,1);
        }

        .studio-scroll::-webkit-scrollbar {
          width: 5px;
          height: 5px;
        }

        .studio-scroll::-webkit-scrollbar-thumb {
          background: #77796d;
          border-radius: 10px;
        }

        .studio-button {
          transition: background .2s ease, color .2s ease, transform .2s ease;
        }

        .studio-button:active {
          transform: scale(.97);
        }

        .console-row {
          animation: console-in .2s ease both;
        }

        @keyframes console-in {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @media (prefers-reduced-motion: reduce) {
          .preview-frame,
          .studio-button {
            transition: none;
          }
        }
      `}</style>

      <div className="mx-auto max-w-[1800px] px-4 py-5 sm:px-7 lg:px-10">
        {/* HEADER */}
        <header className="flex flex-wrap items-center justify-between gap-5 border-b border-[#252820]/15 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center bg-[#293e32] text-[#e9e6de]">
              <Code2 size={19} strokeWidth={1.7} />
            </div>

            <div>
              <h1 className="text-[15px] font-bold tracking-[-.5px]">
                CodeSpace<span className="text-[#b45d3e]">.</span>
              </h1>
              <p className="studio-mono mt-0.5 text-[9px] uppercase tracking-[1.5px] text-[#858477]">
                A frontend experiment
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={downloadHTML}
              title="Download HTML"
              className="studio-button flex items-center gap-2 border border-[#252820]/20 px-3 py-2.5 text-[11px] font-semibold hover:bg-[#dedbd2]"
            >
              <Download size={14} />
              <span className="hidden sm:inline">Export</span>
            </button>

            <button
              onClick={runCode}
              className="studio-button flex items-center gap-2 bg-[#293e32] px-5 py-2.5 text-[11px] font-semibold text-[#f0eee6] hover:bg-[#3a5544]"
            >
              <Play size={13} fill="currentColor" />
              Run
              <span className="ml-1 hidden border-l border-white/20 pl-2 text-[9px] text-white/50 sm:inline">
                Ctrl ↵
              </span>
            </button>
          </div>
        </header>

        {/* INTRO */}
        <section className="flex flex-wrap items-end justify-between gap-5 py-9 sm:py-12">
          <div>
            <p className="studio-mono mb-3 text-[10px] tracking-[2px] text-[#898678]">
              WORKSPACE / 001 — UNTITLED PROJECT
            </p>

            <h2 className="studio-serif text-3xl leading-tight tracking-[-1px] sm:text-5xl">
              An idea takes
              <span className="text-[#b45d3e]"> shape.</span>
            </h2>

            <p className="mt-3 max-w-md text-sm leading-6 text-[#77776c]">
              A small space to experiment, create, and bring things to life.
            </p>
          </div>

          <div className="studio-mono flex items-center gap-3 text-[9px] uppercase tracking-[1px] text-[#858477]">
            <span>HTML</span>
            <span className="text-[#b45d3e]">/</span>
            <span>CSS</span>
            <span className="text-[#b45d3e]">/</span>
            <span>JS</span>
          </div>
        </section>

        {/* EDITOR */}
        <section className="overflow-hidden border border-[#252820]/20 bg-[#20231f] shadow-[0_12px_40px_rgba(38,39,32,.08)]">
          {/* EDITOR TITLE BAR */}
          <div className="flex h-12 items-center justify-between border-b border-white/[0.09] px-4 sm:px-5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#C97861]" />
              <span className="h-2 w-2 rounded-full bg-[#C4A65A]" />
              <span className="h-2 w-2 rounded-full bg-[#809477]" />
            </div>

            <span className="studio-mono text-[10px] text-[#a5a79a]">
              untitled-project
            </span>

            <span className="studio-mono text-[9px] text-[#74776d]">LOCAL</span>
          </div>

          {/* DESKTOP EDITORS */}
          <div className="hidden md:grid md:grid-cols-3">
            {EDITORS.map((editor, index) => {
              const Icon = editor.icon;

              return (
                <div
                  key={editor.id}
                  className={`editor-panel min-w-0 ${
                    index !== 2 ? "border-r border-white/[0.09]" : ""
                  }`}
                >
                  <div className="flex h-11 items-center justify-between border-b border-white/[0.08] px-4">
                    <div className="flex items-center gap-2.5">
                      <Icon size={15} style={{ color: editor.color }} />
                      <span className="text-[11px] font-semibold text-[#d5d5ca]">
                        {editor.label}
                      </span>
                      <span className="studio-mono text-[9px] text-[#74776d]">
                        .{editor.extension}
                      </span>
                    </div>

                    <span className="studio-mono text-[9px] text-[#64675e]">
                      0{index + 1}
                    </span>
                  </div>

                  <Editor
                    height="440px"
                    language={editor.language}
                    value={code[editor.id]}
                    onChange={(value) => updateCode(editor.id, value ?? "")}
                    theme="vs-dark"
                    options={editorOptions}
                  />
                </div>
              );
            })}
          </div>

          {/* MOBILE EDITOR */}
          <div className="md:hidden">
            <div className="flex border-b border-white/[0.09]">
              {EDITORS.map((editor) => {
                const Icon = editor.icon;
                const isActive = activeTab === editor.id;

                return (
                  <button
                    key={editor.id}
                    onClick={() => setActiveTab(editor.id)}
                    className={`relative flex flex-1 items-center justify-center gap-2 py-4 text-[11px] transition ${
                      isActive ? "text-white" : "text-[#85877d]"
                    }`}
                  >
                    <Icon size={14} style={{ color: editor.color }} />
                    {editor.label}

                    {isActive && (
                      <span className="absolute bottom-0 left-1/2 h-[2px] w-7 -translate-x-1/2 bg-[#b45d3e]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="editor-panel">
              <Editor
                height="400px"
                language={activeEditor.language}
                value={code[activeTab]}
                onChange={(value) => updateCode(activeTab, value ?? "")}
                theme="vs-dark"
                options={editorOptions}
              />
            </div>
          </div>

          {/* EDITOR FOOTER */}
          <div className="flex h-9 items-center justify-between border-t border-white/[0.09] px-4">
            <span className="studio-mono text-[9px] text-[#77796e]">UTF-8</span>

            <div className="flex items-center gap-4">
              <span className="studio-mono text-[9px] text-[#77796e]">
                Spaces: 2
              </span>
              <span className="studio-mono text-[9px] text-[#77796e]">
                ES6+
              </span>
            </div>
          </div>
        </section>

        {/* PREVIEW */}
        <section className="mt-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="studio-mono mb-2 text-[9px] tracking-[2px] text-[#858477]">
                02 / OUTPUT
              </p>
              <h3 className="studio-serif text-3xl tracking-[-.5px]">
                The result<span className="text-[#b45d3e]">.</span>
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* AUTO RUN */}
              <button
                onClick={() => setAutoRun((value) => !value)}
                className={`studio-button flex items-center gap-2 border px-3 py-2 text-[10px] font-semibold ${
                  autoRun
                    ? "border-[#293e32]/30 bg-[#dce1d5] text-[#293e32]"
                    : "border-[#252820]/20 text-[#77776c]"
                }`}
              >
                {autoRun ? <Check size={13} /> : <Pause size={13} />}
                Live preview
              </button>

              {/* DEVICE SWITCHER */}
              <div className="flex items-center border border-[#252820]/20 bg-[#e2dfd6] p-1">
                {DEVICES.map((item) => {
                  const Icon = item.icon;
                  const isActive = device === item.id;

                  return (
                    <button
                      key={item.id}
                      title={item.label}
                      onClick={() => setDevice(item.id)}
                      className={`studio-button p-2 ${
                        isActive
                          ? "bg-[#293e32] text-[#f0eee6]"
                          : "text-[#77776c] hover:text-[#252820]"
                      }`}
                    >
                      <Icon size={15} strokeWidth={1.7} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* BROWSER */}
          <div
            className={`overflow-hidden border border-[#252820]/20 bg-[#dcd9d0] ${
              isFullscreen
                ? "fixed inset-3 z-50 flex flex-col shadow-2xl sm:inset-5"
                : ""
            }`}
          >
            {/* BROWSER BAR */}
            <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#252820]/10 px-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#C97861]" />
                  <span className="h-2 w-2 rounded-full bg-[#C4A65A]" />
                  <span className="h-2 w-2 rounded-full bg-[#809477]" />
                </div>

                <span className="studio-mono truncate text-[9px] text-[#77776c] sm:text-[10px]">
                  preview / localhost
                </span>
              </div>

              <div className="flex items-center gap-4">
                <span className="studio-mono hidden text-[9px] uppercase text-[#77776c] sm:block">
                  {selectedDevice.label} · {selectedDevice.width}
                </span>

                <button
                  title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                  onClick={() => setIsFullscreen((value) => !value)}
                  className="text-[#77776c] transition hover:text-[#252820]"
                >
                  {isFullscreen ? (
                    <Minimize2 size={15} />
                  ) : (
                    <Maximize2 size={15} />
                  )}
                </button>
              </div>
            </div>

            {/* PREVIEW CANVAS */}
            <div
              className={`studio-scroll flex justify-center overflow-auto bg-[#d2cfc6] p-3 sm:p-7 ${
                isFullscreen ? "min-h-0 flex-1" : "min-h-[500px]"
              }`}
            >
              <div
                className={`preview-frame relative w-full max-w-full overflow-hidden bg-white shadow-[0_15px_50px_rgba(30,30,25,.12)] ${
                  device === "mobile"
                    ? "min-h-[600px] rounded-[20px] border-[5px] border-[#34372f]"
                    : device === "tablet"
                      ? "min-h-[550px]"
                      : "min-h-[550px]"
                }`}
                style={{
                  width: selectedDevice.width,
                  flexShrink: 0,
                }}
              >
                <iframe
                  ref={iframeRef}
                  title="Live code preview"
                  srcDoc={previewDoc || generatedDocument}
                  sandbox="allow-scripts"
                  className="block h-[600px] w-full border-0 bg-white"
                  style={{
                    height: isFullscreen ? "100%" : "600px",
                    minHeight: isFullscreen ? "100%" : "600px",
                  }}
                />
              </div>
            </div>

            {/* BROWSER FOOTER */}
            <div className="flex h-10 shrink-0 items-center justify-between border-t border-[#252820]/10 px-4">
              <div className="flex items-center gap-2">
                <Circle size={7} fill="#718467" className="text-[#718467]" />
                <span className="studio-mono text-[9px] text-[#77776c]">
                  {isRunning ? "Executing..." : "Preview ready"}
                </span>
              </div>

              <span className="studio-mono text-[9px] text-[#858477]">
                {lastRun
                  ? `Last run ${lastRun.toLocaleTimeString()}`
                  : "Waiting for changes"}
              </span>
            </div>
          </div>
        </section>

        {/* CONSOLE */}
        <section className="mt-5 border border-[#252820]/20 bg-[#e2dfd6]">
          <button
            onClick={() => setShowConsole((value) => !value)}
            className="flex w-full items-center justify-between px-4 py-4 text-left"
          >
            <div className="flex items-center gap-3">
              <Terminal size={15} className="text-[#77776c]" />

              <span className="text-[11px] font-semibold">Console</span>

              <span className="studio-mono text-[9px] text-[#858477]">
                {consoleLogs.length}{" "}
                {consoleLogs.length === 1 ? "entry" : "entries"}
              </span>
            </div>

            <ChevronDown
              size={15}
              className={`text-[#77776c] transition-transform ${
                showConsole ? "rotate-180" : ""
              }`}
            />
          </button>

          {showConsole && (
            <div className="border-t border-[#252820]/15">
              <div className="flex items-center justify-between px-4 py-2">
                <span className="studio-mono text-[9px] uppercase tracking-[1px] text-[#858477]">
                  Runtime output
                </span>

                <button
                  onClick={() => setConsoleLogs([])}
                  className="studio-button flex items-center gap-1 text-[10px] text-[#77776c] hover:text-[#252820]"
                >
                  <X size={12} />
                  Clear
                </button>
              </div>

              <div className="studio-scroll max-h-52 overflow-y-auto">
                {consoleLogs.length === 0 ? (
                  <p className="px-4 py-7 text-center text-[11px] text-[#858477]">
                    No console output yet. Try running your JavaScript.
                  </p>
                ) : (
                  consoleLogs.map((log, index) => (
                    <div
                      key={`${index}-${log.time}`}
                      className={`console-row flex gap-3 border-t border-[#252820]/10 px-4 py-2.5 ${
                        log.type === "error" ? "bg-[#b45d3e]/[0.07]" : ""
                      }`}
                    >
                      <span className="studio-mono shrink-0 text-[9px] text-[#858477]">
                        {log.time}
                      </span>

                      <span
                        className={`studio-mono min-w-0 whitespace-pre-wrap break-words text-[10px] ${
                          log.type === "error"
                            ? "text-[#a34f38]"
                            : log.type === "warn"
                              ? "text-[#9a793b]"
                              : "text-[#41483d]"
                        }`}
                      >
                        {log.message}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>

        {/* FOOTER */}
        {/* FOOTER */}
        <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#252820]/15 py-6">
          <p className="studio-mono text-[9px] tracking-[1.2px] text-[#858477]">
            A SPACE FOR EXPERIMENTATION.
          </p>

          <div className="flex items-center gap-5">
            <a
              href="https://github.com/Rushi-Sutar"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Visit my GitHub profile"
              className="group flex items-center gap-2 text-[#858477] transition-colors duration-200 hover:text-[#293e32]"
            >
              <FaGithub size={15} strokeWidth={1.7} />
              <span className="studio-mono text-[9px]">GITHUB</span>
              <ExternalLink
                size={11}
                className="opacity-50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </a>

            <span className="h-1 w-1 rounded-full bg-[#b45d3e]" />

            <span className="studio-mono text-[9px] text-[#858477]">
              CODESPACE © {new Date().getFullYear()}
            </span>
          </div>
        </footer>
      </div>
    </main>
  );
}

export default CodeEditor;
