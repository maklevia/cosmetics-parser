import { Button, HStack, Popover, Stack, Switch, Text } from "@chakra-ui/react";

interface Props {
  settings: {
    notifyPriceDrop: boolean;
    notifyBackInStock: boolean;
  };
  appSettings: {
    notifyPriceDrop: boolean;
    notifyBackInStock: boolean;
  };
  onUpdate: (patch: Partial<Props["settings"]>) => void;
}

export function ProductNotificationsMenu({ settings, appSettings, onUpdate }: Props) {
  const toggles = [
    {
      key: "notifyPriceDrop" as const,
      label: "Price drops",
      checked: settings.notifyPriceDrop,
      appEnabled: appSettings.notifyPriceDrop,
      hint: "App price drop notifications are off",
    },
    {
      key: "notifyBackInStock" as const,
      label: "Back in stock",
      checked: settings.notifyBackInStock,
      appEnabled: appSettings.notifyBackInStock,
      hint: "App back in stock notifications are off",
    },
  ];

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button variant="outline">
          🔔 Notifications for the product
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
                <Stack key={toggle.key} gap={1}>
                  <HStack justify="space-between">
                    <Text fontSize="sm" color="fg.muted">
                      {toggle.label}
                    </Text>
                    <Switch.Root
                      checked={toggle.appEnabled ? toggle.checked : false}
                      disabled={!toggle.appEnabled}
                      onCheckedChange={(details) => {
                        if (!toggle.appEnabled) return;
                        onUpdate({ [toggle.key]: details.checked });
                      }}
                    >
                      <Switch.HiddenInput />
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                    </Switch.Root>
                  </HStack>
                  {!toggle.appEnabled && (
                    <Text fontSize="xs" color="fg.muted">
                      {toggle.hint}
                    </Text>
                  )}
                </Stack>
              ))}
            </Stack>
          </Popover.Body>
        </Popover.Content>
      </Popover.Positioner>
    </Popover.Root>
  );
}
