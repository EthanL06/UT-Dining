'use client';

import {
  ActionIcon,
  Alert,
  Box,
  Button,
  Divider,
  Group,
  Paper,
  Popover,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { DateTimePicker } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconBell, IconInfoCircle, IconMoodSmile, IconSend } from '@tabler/icons-react';
import { checkNotification, NOTIFICATION_BODY_MAX, NOTIFICATION_TITLE_MAX } from '@ut-dining/core';
import type { Tables } from '@ut-dining/supabase';
import EmojiPicker, { type EmojiClickData } from 'emoji-picker-react';
import { useState } from 'react';
import {
  type NotificationData,
  scheduleNotification,
  sendNotification,
} from '@/app/(private)/dashboard/notifications/action';
import { ConfirmationModal } from './confirmation-modal';

export function NotificationForm({
  notificationTypes,
}: {
  notificationTypes: Tables<'notification_types'>[];
}) {
  const [opened, { open, close }] = useDisclosure(false);
  const [isLoading, setIsLoading] = useState(false);
  const [titleEmojiOpened, { open: openTitleEmoji, close: closeTitleEmoji }] = useDisclosure(false);
  const [bodyEmojiOpened, { open: openBodyEmoji, close: closeBodyEmoji }] = useDisclosure(false);

  const form = useForm<NotificationData>({
    initialValues: {
      title: '',
      body: '',
      redirectLink: '',
      scheduledAt: undefined,
      isScheduled: false,
      notification_type_id: '',
    },
    validate: {
      title: (value) => {
        if (!value.trim()) return 'Title is required';
        return value.trim().length > NOTIFICATION_TITLE_MAX
          ? `Keep the title under ${NOTIFICATION_TITLE_MAX} characters`
          : null;
      },
      body: (value) => {
        if (!value.trim()) return 'Body is required';
        return value.trim().length > NOTIFICATION_BODY_MAX
          ? `Keep the body under ${NOTIFICATION_BODY_MAX} characters`
          : null;
      },
      redirectLink: (value) => {
        if (!value) return null;
        const checked = checkNotification({ title: 'x', body: 'x', redirectUrl: value });
        return checked.ok ? null : checked.error;
      },
      scheduledAt: (value, values) => {
        if (values.isScheduled && !value) {
          return 'Please select a date and time for scheduled notification';
        }
        if (values.isScheduled && value && value <= new Date(Date.now() + 60000)) {
          return 'Scheduled time must be at least 1 minute in the future';
        }
        return null;
      },
      notification_type_id: (value) => (value.length < 1 ? 'Notification type is required' : null),
    },
  });

  const handleEmojiClick = (emojiData: EmojiClickData, field: 'title' | 'body') => {
    const currentValue = form.values[field];
    form.setFieldValue(field, currentValue + emojiData.emoji);

    if (field === 'title') {
      closeTitleEmoji();
    } else {
      closeBodyEmoji();
    }
  };

  const handleSubmit = async (values: NotificationData) => {
    setIsLoading(true);

    try {
      const result = values.isScheduled
        ? await scheduleNotification(values)
        : await sendNotification(values);

      if (result.success) {
        notifications.show({
          title: 'Success!',
          message: result.message,
          color: 'green',
        });

        form.reset();
        close();
      } else {
        notifications.show({
          title: 'Error',
          message: 'Failed to send notification. Please try again.',
          color: 'red',
        });
      }
    } catch {
      notifications.show({
        title: 'Error',
        message: 'An unexpected error occurred. Please try again.',
        color: 'red',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Paper withBorder p="xl" radius="md">
        <Stack gap="lg">
          <Group>
            <IconBell size={24} />
            <Title order={2}>Send Push Notification</Title>
          </Group>

          <Alert
            icon={<IconInfoCircle size={16} />}
            title="Push Notification Guidelines"
            color="blue"
            variant="light"
          >
            <Text size="sm">
              Keep your title concise (under 50 characters) and body informative (under 150
              characters) for optimal display across all devices.
            </Text>
          </Alert>

          <form onSubmit={form.onSubmit(open)}>
            <Stack gap="md">
              <Box>
                <TextInput
                  label="Notification Title"
                  placeholder="Enter notification title"
                  required
                  rightSection={
                    <Popover
                      opened={titleEmojiOpened}
                      onClose={closeTitleEmoji}
                      width={350}
                      position="bottom-end"
                      withArrow
                    >
                      <Popover.Target>
                        <ActionIcon
                          aria-label="Add emoji to title"
                          variant="subtle"
                          color="gray"
                          onClick={titleEmojiOpened ? closeTitleEmoji : openTitleEmoji}
                        >
                          <IconMoodSmile size={16} />
                        </ActionIcon>
                      </Popover.Target>
                      <Popover.Dropdown p={0}>
                        <EmojiPicker
                          onEmojiClick={(emojiData) => handleEmojiClick(emojiData, 'title')}
                          width={350}
                          height={400}
                        />
                      </Popover.Dropdown>
                    </Popover>
                  }
                  {...form.getInputProps('title')}
                />
              </Box>

              <Box>
                <Textarea
                  label="Notification Body"
                  placeholder="Enter notification message"
                  required
                  minRows={3}
                  maxRows={6}
                  autosize
                  rightSection={
                    <Popover
                      opened={bodyEmojiOpened}
                      onClose={closeBodyEmoji}
                      width={350}
                      position="bottom-end"
                      withArrow
                    >
                      <Popover.Target>
                        <ActionIcon
                          aria-label="Add emoji to body"
                          variant="subtle"
                          color="gray"
                          onClick={bodyEmojiOpened ? closeBodyEmoji : openBodyEmoji}
                          style={{ marginTop: '4px' }}
                        >
                          <IconMoodSmile size={16} />
                        </ActionIcon>
                      </Popover.Target>
                      <Popover.Dropdown p={0}>
                        <EmojiPicker
                          onEmojiClick={(emojiData) => handleEmojiClick(emojiData, 'body')}
                          width={350}
                          height={400}
                        />
                      </Popover.Dropdown>
                    </Popover>
                  }
                  {...form.getInputProps('body')}
                />
              </Box>

              <Select
                label="Notification Type"
                placeholder="Select notification type"
                required
                data={notificationTypes.map((type) => ({
                  value: type.id,
                  label: type.name,
                }))}
                {...form.getInputProps('notification_type_id')}
              />

              <TextInput
                label="Redirect Link (Optional)"
                placeholder="/location/J2 Dining or https://utdining.app"
                description="App screen or web page to open when the notification is tapped"
                {...form.getInputProps('redirectLink')}
              />

              <Divider />

              <Switch
                label="Schedule for later"
                description="Send notification at a specific date and time"
                {...form.getInputProps('isScheduled', { type: 'checkbox' })}
              />

              {form.values.isScheduled && (
                <DateTimePicker
                  dropdownType="modal"
                  label="Schedule Date & Time"
                  placeholder="Select date and time"
                  required
                  minDate={new Date(Date.now() + 60000)}
                  timePickerProps={{
                    withDropdown: true,
                    popoverProps: {
                      withinPortal: false,
                    },
                    format: '12h',
                  }}
                  {...form.getInputProps('scheduledAt')}
                />
              )}

              <Group justify="flex-end" mt="md">
                <Button type="submit" leftSection={<IconSend size={16} />}>
                  {form.values.isScheduled ? 'Schedule Notification' : 'Send Now'}
                </Button>
              </Group>
            </Stack>
          </form>
        </Stack>
      </Paper>

      <ConfirmationModal
        opened={opened}
        onClose={close}
        onConfirm={() => handleSubmit(form.values)}
        data={form.values}
        isLoading={isLoading}
      />
    </>
  );
}
