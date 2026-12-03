import type React from 'react';

import { ChangelogModal } from '~/components/changelog/ChangelogModal';
import { SectionBoundary } from '~/components/ui/SectionBoundary';
import { useVersionCheck } from '~/hooks/useVersionCheck';

interface VersionCheckProviderProps {
  children: React.ReactNode;
}

export const VersionCheckProvider: React.FC<VersionCheckProviderProps> = ({ children }) => {
  const { handleUpdate, handleIgnore, handleDismissWhatsNew } = useVersionCheck();

  return (
    <>
      {children}
      <SectionBoundary name="changelog-modal">
        <ChangelogModal
          onUpdate={handleUpdate}
          onIgnore={handleIgnore}
          onDismissWhatsNew={handleDismissWhatsNew}
        />
      </SectionBoundary>
    </>
  );
};
