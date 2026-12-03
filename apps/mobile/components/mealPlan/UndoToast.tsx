import { Toast } from '~/components/ui/Toast';

const DEFAULT_DURATION_MS = 4000;

export const UndoToast = ({
  message,
  bottom,
  duration = DEFAULT_DURATION_MS,
  onUndo,
}: {
  message: string;
  bottom: number;
  duration?: number;
  onUndo: () => void;
}) => (
  <Toast
    testID="meal-plan-undo-toast"
    bottom={bottom}
    title={message}
    progress={{ durationMs: duration, testID: 'meal-plan-undo-progress' }}
    action={{ label: 'Undo', onPress: onUndo, testID: 'meal-plan-undo-button' }}
  />
);
