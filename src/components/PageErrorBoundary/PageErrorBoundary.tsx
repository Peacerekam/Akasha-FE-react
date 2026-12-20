import React from "react";

import { PageMessage } from "../PageMessage";
import { useLocation } from "react-router-dom";

type BoundaryProps = { pathname: string; children: React.ReactNode };

class Boundary extends React.Component<BoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: BoundaryProps) {
    // leaving the broken page is enough to recover
    if (this.state.hasError && prevProps.pathname !== this.props.pathname) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return <PageMessage message="Failed to load this page.\nPlease refresh and try again." />;
  }
}

// Without it, a page whose code can't be downloaded would take the navbar and footer down with it.
export const PageErrorBoundary: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  return <Boundary pathname={pathname}>{children}</Boundary>;
};
