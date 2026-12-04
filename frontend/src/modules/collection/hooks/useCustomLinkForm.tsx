import { api } from "@fe/config/api";
import { useCheckLink } from "@fe/modules/collection/hooks/useCheckLink";
import { variantPickerDialog } from "@fe/modules/collection/components/VariantPickerDialog";
import type { CustomLinkResponse } from "@fe/modules/collection/components/ParseForm/types/parsedProduct";
import { isAxiosError } from "axios";
import { useState } from "react";

interface UseCustomLinkFormParams {
  productId: number;
  recordId?: number;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

export function useCustomLinkForm({
  productId,
  recordId,
  onClose,
  onSaved,
}: UseCustomLinkFormParams) {
  const [customUrl, setCustomUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { checkLink } = useCheckLink();

  const saveCustomLink = async (
    variantId?: string,
  ): Promise<CustomLinkResponse> => {
    const response = recordId
      ? await api.put(
          `/product/${productId}/records/${recordId}/custom-link`,
          { customUrl: customUrl.trim(), variantId },
        )
      : await api.post(`/product/${productId}/custom-link`, {
          customUrl: customUrl.trim(),
          variantId,
        });
    return response.data;
  };

  const submitVariant = async (variantId: string): Promise<boolean> => {
    const response = await saveCustomLink(variantId);

    if (response?.status !== "saved") {
      throw new Error("Variant could not be saved");
    }

    await onSaved();
    return true;
  };

  const handleSave = async () => {
    if (!customUrl.trim()) return;

    if (!checkLink(customUrl.trim())) {
      setErrorMessage("Invalid link format");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const response = await saveCustomLink();

      if (response?.status === "saved") {
        onClose();
        await onSaved();
      } else if (response?.status === "needs_variant") {
        onClose();
        variantPickerDialog.open("a", {
          needsVariant: {
            primaryStore: response.primaryStore,
            product: response.product,
            variants: response.variants,
          },
          productLink: customUrl.trim(),
          refreshProducts: () => {},
          onVariantSelect: submitVariant,
        });
      }
    } catch (error) {
      const apiMessage =
        isAxiosError(error) &&
        error.response &&
        error.response.status < 500 &&
        error.response.data?.message;

      setErrorMessage(apiMessage ?? "Could not save the custom link");
    } finally {
      setIsSaving(false);
    }
  };

  return { customUrl, setCustomUrl, isSaving, errorMessage, handleSave };
}
