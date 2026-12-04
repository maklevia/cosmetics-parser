import {
  Button,
  createOverlay,
  Dialog,
  HStack,
  Input,
  Portal,
  Text,
  VStack,
} from "@chakra-ui/react";
import { DialogCloseTrigger } from "@fe/components/ui/dialog";
import { variantPickerDialog } from "@fe/modules/collection/components/VariantPickerDialog";
import type { CustomLinkResponse } from "@fe/modules/collection/components/ParseForm/types/parsedProduct";
import { api } from "@fe/config/api";
import { useCheckLink } from "@fe/modules/collection/hooks/useCheckLink";
import { isAxiosError } from "axios";
import { useRef, useState } from "react";

interface Props {
  productId: number;
  storeName: string;
  recordId?: number;
  onSaved: () => void | Promise<void>;
}

export const replaceStoreRecordDialog = createOverlay((props: Props) => {
  const { productId, storeName, recordId, onSaved } = props;
  const [customUrl, setCustomUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { checkLink } = useCheckLink();
  const contentRef = useRef<HTMLDivElement>(null);

  const saveOverride = async (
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
    const response = await saveOverride(variantId);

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
      const response = await saveOverride();

      if (response?.status === "saved") {
        replaceStoreRecordDialog.close("a");
        await onSaved();
      } else if (response?.status === "needs_variant") {
        replaceStoreRecordDialog.close("a");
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

  return (
    <Dialog.Root {...props} size="lg" placement="center" initialFocusEl={() => contentRef.current}>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content w="min(560px, 90vw)" _dark={{ bg: "#4A3535" }} ref={contentRef} tabIndex={-1}>
            <Dialog.Header>
              <Dialog.Title fontSize="xl">
                {recordId ? `Replace ${storeName} record` : `Add ${storeName} record`}
              </Dialog.Title>
            </Dialog.Header>

            <Dialog.Body>
              <VStack gap={4} alignItems="stretch">
                <Text color="fg.muted" fontSize="sm">
                  {recordId
                    ? `Paste a direct link to the product variant on ${storeName}. It will replace the parsed record for you only.`
                    : `Paste a direct link to the product on ${storeName}. It will add this record for you only.`}
                </Text>

                <Input
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://..."
                />

                {errorMessage && (
                  <Text color="red.500" fontSize="sm">
                    {errorMessage}
                  </Text>
                )}
              </VStack>
            </Dialog.Body>

            <Dialog.Footer>
              <HStack gap={3}>
                <Button variant="outline" onClick={() => replaceStoreRecordDialog.close("a")}>
                  Cancel
                </Button>
                <Button
                  color="white"
                  bg="brand.solid"
                  _hover={{ bg: "brand.hover" }}
                  onClick={handleSave}
                  loading={isSaving}
                  disabled={!customUrl.trim()}
                >
                  Save
                </Button>
              </HStack>
            </Dialog.Footer>
            <DialogCloseTrigger />
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
});
