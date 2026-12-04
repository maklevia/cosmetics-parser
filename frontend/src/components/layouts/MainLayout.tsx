import { Box } from "@chakra-ui/react";
import { Header } from "@fe/components/layouts/Header/Header";
import { Outlet } from "react-router-dom";
import { addProductDialog } from "@fe/modules/collection/components/AddProductDialog";
import { productDetailDialog } from "@fe/modules/collection/components/ProductDetailDialog";
import { variantPickerDialog } from "@fe/modules/collection/components/VariantPickerDialog";
import { replaceStoreRecordDialog } from "@fe/modules/collection/components/ReplaceStoreRecordDialog";
import { deleteProductDialog } from "@fe/modules/collection/components/CollectionArea/components/DeleteProductDialog";

export function MainLayout() {
  return (
    <Box bg="surface.page" minH="100vh" w="100%">
      <Header />
      <Box p={6}>
        <Outlet />
      </Box>
      <addProductDialog.Viewport />
      <variantPickerDialog.Viewport />
      <replaceStoreRecordDialog.Viewport />
      <productDetailDialog.Viewport />
      <deleteProductDialog.Viewport />
    </Box>
  );
}
