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
import { useCustomLinkForm } from "@fe/modules/collection/hooks/useCustomLinkForm";
import { useRef } from "react";

interface Props {
  productId: number;
  storeName: string;
  recordId?: number;
  onSaved: () => void | Promise<void>;
}

export const replaceStoreRecordDialog = createOverlay((props: Props) => {
  const { productId, storeName, recordId, onSaved } = props;
  const { customUrl, setCustomUrl, isSaving, errorMessage, handleSave } =
    useCustomLinkForm({
      productId,
      recordId,
      onClose: () => replaceStoreRecordDialog.close("a"),
      onSaved,
    });
  const contentRef = useRef<HTMLDivElement>(null);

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
