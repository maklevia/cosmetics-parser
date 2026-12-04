import type { ProductRecord } from "@fe/modules/collection/components/ParseForm/types/parsedProduct";
import { StoreRecordRow } from "@fe/modules/collection/components/ProductStoreRecordsCard/StoreRecordRow";
import {
  Box,
  Button,
  Card,
  Image,
  Stack,
  Text,
} from "@chakra-ui/react";

interface ProductStoreRecordsCardProps {
  products: ProductRecord[];
  storeName: string;
  onReplaceRecord?: (record: ProductRecord) => void;
  onAddCustomLink?: () => void;
  onRemoveRecord?: (record: ProductRecord) => void;
}

export function ProductStoreRecordsCard({
  products,
  storeName,
  onReplaceRecord,
  onAddCustomLink,
  onRemoveRecord,
}: ProductStoreRecordsCardProps) {
  const firstProduct = products[0];

  return (
    <Card.Root
      flex="1"
      minWidth="280px"
      minHeight="450px"
      borderRadius="2xl"
      variant="outline"
      overflow="hidden"
      boxShadow="sm"
      _dark={{ bg: "#2F2121", borderColor: "whiteAlpha.100" }}
    >
      <Box
        bg="rgb(240, 230, 228)"
        py={3}
        px={4}
        borderBottom="1px solid"
        borderColor="blackAlpha.100"
        _dark={{ bg: "#3D2A2A", borderColor: "whiteAlpha.100" }}
      >
        <Text fontWeight="bold" fontSize="lg" color="brand.text" _dark={{ color: "white" }}>
          {storeName}
        </Text>
      </Box>

      {products.length === 0 || !firstProduct ? (
        <Card.Body justifyContent="center" alignItems="center">
          <Text color="fg.muted" textAlign="center" fontSize="sm">
            Product not found on {storeName}
          </Text>
          {onAddCustomLink && (
            <Button
              variant="outline"
              size="sm"
              mt={3}
              color="brand.text"
              borderColor="brand.text"
              _dark={{
                color: "#E9D8DB",
                borderColor: "rgba(233, 216, 219, 0.4)",
                _hover: { bg: "rgba(233, 216, 219, 0.1)" },
              }}
              onClick={onAddCustomLink}
            >
              Add custom link
            </Button>
          )}
        </Card.Body>
      ) : (
        <Card.Body gap="4" px={4} py={5} display="flex" flexDirection="column">
          <Box
            bg="white"
            _dark={{ bg: "rgba(0,0,0,0.15)" }}
            p={2}
            borderRadius="xl"
            alignSelf="center"
            w="100%"
            h="180px"
            display="flex"
            alignItems="center"
            justifyContent="center"
          >
            <Image
              src={firstProduct.image}
              alt="Product Image"
              maxHeight="100%"
              maxWidth="100%"
              objectFit="contain"
            />
          </Box>

          <Box>
            <Text fontSize="xs" color="fg.muted" fontWeight="bold" textTransform="uppercase">
              {firstProduct.brand}
            </Text>
            <Card.Title fontSize="sm" lineClamp={2} mt={1}>
              {firstProduct.name}
            </Card.Title>
          </Box>

          <Stack gap={3} mt="auto">
            {products.map((product, index) => (
              <StoreRecordRow
                key={product.variantId ?? `${product.link}-${index}`}
                record={product}
                onReplaceRecord={onReplaceRecord}
                onRemoveRecord={onRemoveRecord}
              />
            ))}
          </Stack>
        </Card.Body>
      )}
    </Card.Root>
  );
}
