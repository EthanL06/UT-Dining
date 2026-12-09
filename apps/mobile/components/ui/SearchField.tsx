import { Search } from 'lucide-react-native';
import type { Ref } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { CloseButton } from '~/components/ui/IconButton';
import { Text, TextInput, type TextInputHandle } from '~/components/ui/Text';
import { useTheme } from '~/utils/theme';

export const SearchField = ({
  inputRef,
  query,
  onQueryChange,
  placeholder,
  size = 'body',
  showCancel,
  onCancel,
  onFocus,
  onSubmit,
  testID,
  clearTestID,
  cancelTestID,
  className,
}: {
  inputRef?: Ref<TextInputHandle>;
  query: string;
  onQueryChange: (query: string) => void;
  placeholder: string;
  size?: 'body' | 'callout';
  showCancel: boolean;
  onCancel: () => void;
  onFocus?: () => void;
  onSubmit?: () => void;
  testID?: string;
  clearTestID?: string;
  cancelTestID?: string;
  className?: string;
}) => {
  const theme = useTheme();

  return (
    <View className={`flex-row items-center gap-x-3 ${className ?? ''}`}>
      <View
        className="h-10 flex-1 flex-row items-center gap-x-2 rounded-full px-3"
        style={{ backgroundColor: theme.fill }}
      >
        <Search size={17} color={theme.secondaryLabel} />
        <TextInput
          testID={testID}
          ref={inputRef}
          variant={size}
          className="flex-1"
          placeholder={placeholder}
          autoCapitalize="none"
          autoCorrect={false}
          value={query}
          onChangeText={onQueryChange}
          onFocus={onFocus}
          onSubmitEditing={onSubmit}
          returnKeyType="search"
          clearButtonMode="never"
        />
        {query.length > 0 && (
          <CloseButton
            testID={clearTestID}
            accessibilityLabel="Clear search"
            surface="plain"
            strokeWidth={2}
            onPress={() => onQueryChange('')}
          />
        )}
      </View>
      {showCancel && (
        <Pressable
          testID={cancelTestID}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => {
            Keyboard.dismiss();
            onCancel();
          }}
        >
          <Text variant={size} tone="tint">
            Cancel
          </Text>
        </Pressable>
      )}
    </View>
  );
};
