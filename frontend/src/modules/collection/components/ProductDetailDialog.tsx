import { createOverlay, Dialog, Portal, Button, HStack, Box, Text } from "@chakra-ui/react";
import { ProductStoreRecordsCard } from "./ProductStoreRecordsCard";
import { ProductNotificationsMenu } from "./ProductNotificationsMenu";
import type { ProductRecord } from "@fe/modules/collection/components/ParseForm/types/parsedProduct";
import type { StoreName } from "@fe/types/store.typedefs";
import { formatStoreName } from "@fe/utils/stringUtils";
import { useProductDetails } from "@fe/modules/collection/components/CollectionArea/hooks/useProductDetails";
import { useAuth } from "@fe/modules/auth/hooks/useAuth";
import { deleteProductDialog } from "@fe/modules/collection/components/CollectionArea/components/DeleteProductDialog";
import { replaceStoreRecordDialog } from "@fe/modules/collection/components/ReplaceStoreRecordDialog";
import { DialogCloseTrigger } from "@fe/components/ui/dialog";
import { useEffect, useRef } from "react";

interface Props {
  productId: number;
  refreshProducts?: () => void;
}

export const productDetailDialog = createOverlay((props: Props) => {
  const { productId, refreshProducts } = props;
  const { user } = useAuth();
  const { isLoading, productDetails, notificationSettings, showDetails, updateNotificationSettings, removeRecordOverride, removeCustomRecord } = useProductDetails();
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    showDetails(productId);
  }, [productId, showDetails]);

  const handleReplaceRecord = (record: ProductRecord) => {
    if (!record.recordId || record.isUserAdded) {
      // user-added rows have no platform record to override — re-run the add flow
      replaceStoreRecordDialog.open("a", {
        productId,
        storeName: formatStoreName(record.storeName),
        onSaved: () => showDetails(productId),
      });
      return;
    }

    replaceStoreRecordDialog.open("a", {
      productId,
      recordId: record.recordId,
      storeName: formatStoreName(record.storeName),
      onSaved: () => showDetails(productId),
    });
  };

  return (
    <Dialog.Root {...props} size="xl" placement="center" initialFocusEl={() => contentRef.current}>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content w="min(1100px, 90vw)" maxW="min(1100px, 90vw)" _dark={{ bg: "#4A3535" }} ref={contentRef} tabIndex={-1}>
            <Dialog.Header>
              <Dialog.Title fontSize="2xl">Product Details</Dialog.Title>
            </Dialog.Header>

            <Dialog.Body>
              {isLoading || !productDetails ? (
                <Box py={20} textAlign="center">
                  <Text color="fg.muted">Loading details...</Text>
                </Box>
              ) : (
                <HStack alignItems="stretch" width="100%" gap={4} overflowX="auto" pb={4} pt={2}>
                  {(
                    Object.entries(productDetails) as [
                      StoreName,
                      ProductRecord[],
                    ][]
                  ).map(([storeName, products]) => (
                    <ProductStoreRecordsCard
                      key={storeName}
                      products={products}
                      storeName={formatStoreName(storeName)}
                      onReplaceRecord={handleReplaceRecord}
                      onRevertRecord={(record) => {
                        if (record.recordId) {
                          removeRecordOverride(productId, record.recordId);
                        }
                      }}
                      onAddCustomLink={() =>
                        replaceStoreRecordDialog.open("a", {
                          productId,
                          storeName: formatStoreName(storeName),
                          onSaved: () => showDetails(productId),
                        })
                      }
                      onRemoveRecord={(record) =>
                        removeCustomRecord(productId, record.storeName)
                      }
                    />
                  ))}
                </HStack>
              )}
            </Dialog.Body>

            <Dialog.Footer>
              <HStack gap={3}>
                {notificationSettings && (
                  <ProductNotificationsMenu
                    settings={notificationSettings}
                    appSettings={{
                      notifyPriceDrop: user?.notifyPriceDrop ?? true,
                      notifyBackInStock: user?.notifyBackInStock ?? true,
                    }}
                    onUpdate={(patch) =>
                      updateNotificationSettings(productId, patch)
                    }
                  />
                )}
                <Button colorPalette="red" variant="outline" onClick={() => deleteProductDialog.open("a", {productId, refreshProducts})}>
                  Delete product from Collection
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
