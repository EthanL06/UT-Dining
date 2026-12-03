import { Component, type ComponentType, type ErrorInfo, type ReactNode } from 'react';
import { useQaBreakStore } from '~/store/useQaBreakStore';
import { log } from '~/utils/log';
import { isSectionBroken } from '~/utils/qaBreak';

interface SectionBoundaryProps {
  name: string;
  children: ReactNode;
  fallback?: ReactNode;
  onHide?: (revision: number) => void;
}

interface BoundaryProps extends SectionBoundaryProps {
  resetKey: number;
}

interface BoundaryState {
  status: 'shown' | 'hidden';
  resetKey: number;
}

class QaBreakError extends Error {}

class Boundary extends Component<BoundaryProps, BoundaryState> {
  constructor(props: BoundaryProps) {
    super(props);
    this.state = { status: 'shown', resetKey: props.resetKey };
  }

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { status: 'hidden' };
  }

  static getDerivedStateFromProps(
    props: BoundaryProps,
    state: BoundaryState,
  ): BoundaryState | null {
    return props.resetKey === state.resetKey ? null : { status: 'shown', resetKey: props.resetKey };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onHide?.(this.props.resetKey);
    if (error instanceof QaBreakError) {
      log.warn(error.message);
      return;
    }
    log.error('Section failed and was hidden', error, {
      source: 'section-boundary',
      section: this.props.name,
      componentStack: info.componentStack,
    });
  }

  render() {
    switch (this.state.status) {
      case 'shown':
        return this.props.children;
      case 'hidden':
        return this.props.fallback ?? null;
    }
  }
}

const QaBreakProbe = ({ name }: { name: string }) => {
  const broken = useQaBreakStore((state) => isSectionBroken(state.broken, name));
  if (broken) throw new QaBreakError(`QA Menu broke ${name}`);
  return null;
};

export const useQaBreakRevision = () => useQaBreakStore((state) => state.revision);

export const SectionBoundary = ({ name, children, fallback, onHide }: SectionBoundaryProps) => {
  const revision = useQaBreakRevision();
  return (
    <Boundary name={name} fallback={fallback} onHide={onHide} resetKey={revision}>
      <QaBreakProbe name={name} />
      {children}
    </Boundary>
  );
};

export const withSectionBoundary = <P extends object>(name: string, Inner: ComponentType<P>) => {
  const Bounded = (props: P) => (
    <SectionBoundary name={name}>
      <Inner {...props} />
    </SectionBoundary>
  );
  Bounded.displayName = `SectionBoundary(${name})`;
  return Bounded;
};
