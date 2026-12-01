import { api } from "@fe/config/api";
import { useState } from "react";
import { useAuth } from "@fe/modules/auth/hooks/useAuth";

interface NotificationSettingsPatch {
  notifyPriceDrop?: boolean;
  notifyBackInStock?: boolean;
}

export function useUpdateNotificationSettings() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { reloadUser } = useAuth();

  const updateSettings = async (data: NotificationSettingsPatch) => {
    setIsLoading(true);
    setError(null);
    try {
      await api.patch('/user/notification-settings', data);
      await reloadUser();
    } catch {
      setError("Failed to update notification settings");
    } finally {
      setIsLoading(false);
    }
  };

  return { updateSettings, isLoading, error };
}
