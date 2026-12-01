import { Card, HStack, Stack, Switch, Text } from "@chakra-ui/react";
import { useAuth } from "@fe/modules/auth/hooks/useAuth";
import { useUpdateNotificationSettings } from "./hooks/useUpdateNotificationSettings";

export function NotificationSettingsCard() {
  const { user } = useAuth();
  const { updateSettings, isLoading } = useUpdateNotificationSettings();

  const settings = [
    {
      key: "notifyPriceDrop" as const,
      label: "Price drop notifications",
      checked: user?.notifyPriceDrop ?? true,
    },
    {
      key: "notifyBackInStock" as const,
      label: "Back in stock notifications",
      checked: user?.notifyBackInStock ?? true,
    },
  ];

  return (
    <Card.Root size="lg" variant="outline" w="100%" borderRadius="2xl" boxShadow="sm" bg="white" _dark={{ bg: "surface.page", borderColor: "whiteAlpha.100" }}>
      <Card.Header pb={2}>
        <Card.Title fontSize="xl">Notifications</Card.Title>
      </Card.Header>
      <Card.Body pt={2}>
        <Stack gap={2}>
          {settings.map((setting) => (
            <HStack key={setting.key} justify="space-between" py={2}>
              <Text color="fg.muted">{setting.label}</Text>
              <Switch.Root
                checked={setting.checked}
                onCheckedChange={(details) =>
                  updateSettings({ [setting.key]: details.checked })
                }
                disabled={isLoading}
              >
                <Switch.HiddenInput />
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
              </Switch.Root>
            </HStack>
          ))}
        </Stack>
      </Card.Body>
    </Card.Root>
  );
}
