import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error("UI error:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="page-shell narrow-shell not-found">
        <h1>Something went wrong.</h1>
        <p className="lede" style={{ margin: "0 auto 24px" }}>
          The page hit an unexpected error. Reloading usually fixes it.
        </p>
        <button className="btn" onClick={() => window.location.reload()}>Reload page</button>
      </main>
    );
  }
}
