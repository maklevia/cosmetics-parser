import { Button, HStack, Popover, Stack, Switch, Text } from "@chakra-ui/react";

interface Props {
  settings: {
    notifyPriceDrop: boolean;
    notifyBackInStock: boolean;
  };
  onUpdate: (patch: Partial<Props["settings"]>) => void;
}

export function ProductNotificationsMenu({ settings, onUpdate }: Props) {
  const toggles = [
    {
      key: "notifyPriceDrop" as const,
      label: "Price drops",
      checked: settings.notifyPriceDrop,
    },
    {
      key: "notifyBackInStock" as const,
      label: "Back in stock",
      checked: settings.notifyBackInStock,
    },
  ];

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="sm" aria-label="Notification settings">
          🔔
        </Button>
      </Popover.Trigger>
      <Popover.Positioner>
        <Popover.Content w="260px">
          <Popover.Arrow />
          <Popover.Body>
            <Stack gap={2}>
              <Text fontWeight="semibold" fontSize="sm">
                Notifications
              </Text>
              {toggles.map((toggle) => (
                <HStack key={toggle.key} justify="space-between">
                  <Text fontSize="sm" color="fg.muted">
                    {toggle.label}
                  </Text>
                  <Switch.Root
                    checked={toggle.checked}
                    onCheckedChange={(details) =>
                      onUpdate({ [toggle.key]: details.checked })
                    }
                  >
                    <Switch.HiddenInput />
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Root>
                </HStack>
              ))}
            </Stack>
          </Popover.Body>
        </Popover.Content>
      </Popover.Positioner>
    </Popover.Root>
  );
}
