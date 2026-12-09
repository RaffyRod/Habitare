import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };

type State = {
  error: Error | null;
};

/**
 * Last-resort UI when a render throws — avoids permanent black screen in Electron.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Habitare UI crashed", error, info.componentStack);
  }

  private reload = () => {
    this.setState({ error: null });
    // HashRouter (Electron file://) needs #/login; BrowserRouter must not keep a hash.
    if (window.location.protocol === "file:") {
      window.location.hash = "#/login";
      window.location.reload();
      return;
    }
    window.location.assign(`${window.location.origin}/login`);
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main
        className="flex min-h-screen items-center justify-center px-4 py-10"
        style={{
          background: "var(--page, #0b1210)",
          color: "var(--ink, #e8f2ec)",
        }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-8 shadow-soft"
          style={{
            background: "var(--surface, #121c18)",
            borderColor: "var(--line, #2a3a32)",
          }}
        >
          <h1 className="font-brand m-0 text-3xl font-semibold">
            Habitare se detuvo
          </h1>
          <p
            className="mt-3 text-sm"
            style={{ color: "var(--muted, #9aaba2)" }}
          >
            La interfaz encontró un error inesperado. Puedes reintentar sin
            perder la instalación.
          </p>
          <p
            className="mt-3 break-words rounded-lg border px-3 py-2 text-xs"
            style={{
              borderColor: "var(--line, #2a3a32)",
              color: "var(--muted, #9aaba2)",
            }}
          >
            {this.state.error.message || "Error desconocido"}
          </p>
          <button
            type="button"
            className="mt-5 w-full rounded-xl px-4 py-3 text-sm font-bold text-white"
            style={{ background: "var(--green-700, #1a6b4a)" }}
            onClick={this.reload}
          >
            Reintentar
          </button>
        </div>
      </main>
    );
  }
}
