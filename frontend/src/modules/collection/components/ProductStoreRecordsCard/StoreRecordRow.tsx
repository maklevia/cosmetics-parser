import type { ProductRecord } from "@fe/modules/collection/components/ParseForm/types/parsedProduct";
import {
  Badge,
  Box,
  Button,
  HStack,
  IconButton,
  Menu,
  Text,
} from "@chakra-ui/react";
import { LuEllipsisVertical } from "react-icons/lu";
import { Link } from "react-router-dom";

interface StoreRecordRowProps {
  record: ProductRecord;
  onReplaceRecord?: (record: ProductRecord) => void;
  onRemoveRecord?: (record: ProductRecord) => void;
}

export function StoreRecordRow({
  record,
  onReplaceRecord,
  onRemoveRecord,
}: StoreRecordRowProps) {
  return (
    <Box
      bg="gray.50"
      _dark={{ bg: "rgba(0,0,0,0.15)" }}
      p={3}
      borderRadius="xl"
    >
      <HStack justify="space-between">
        <Text fontSize="lg" fontWeight="bold">
          ₴{record.price}
        </Text>
        <HStack gap={2}>
          {record.options?.warehouse && (
            <Badge colorPalette="pink" variant="subtle">
              {record.options.warehouse.toUpperCase()}
            </Badge>
          )}
          <Badge colorPalette={record.inStock ? "green" : "red"} variant="subtle">
            {record.inStock ? "In stock" : "Out of stock"}
          </Badge>
          {record.isCustom && (
            <Badge colorPalette="purple" variant="subtle">
              Custom
            </Badge>
          )}
          {(onReplaceRecord || (onRemoveRecord && record.isCustom)) && (
            <Menu.Root>
              <Menu.Trigger asChild aria-label="Store record actions">
                <IconButton variant="ghost" size="xs">
                  <LuEllipsisVertical />
                </IconButton>
              </Menu.Trigger>
              <Menu.Positioner>
                <Menu.Content>
                  {onReplaceRecord && (
                    <Menu.Item
                      value="replace"
                      onSelect={() => onReplaceRecord(record)}
                    >
                      Replace with custom link
                    </Menu.Item>
                  )}
                  {onRemoveRecord && record.isCustom && (
                    <Menu.Item
                      value="remove"
                      onSelect={() => onRemoveRecord(record)}
                    >
                      {record.replacesRecordId
                        ? "Revert to parsed"
                        : "Remove custom record"}
                    </Menu.Item>
                  )}
                </Menu.Content>
              </Menu.Positioner>
            </Menu.Root>
          )}
        </HStack>
      </HStack>

      {record.lowestMonthPrice && (
        <Text fontSize="xs" color="fg.muted" mt={1}>
          Lowest price for the last month: ₴{record.lowestMonthPrice}
        </Text>
      )}

      <Button
        asChild
        variant="outline"
        size="sm"
        mt={2}
        w="100%"
        color="brand.text"
        borderColor="brand.text"
        _dark={{
          color: "#E9D8DB",
          borderColor: "rgba(233, 216, 219, 0.4)",
          _hover: { bg: "rgba(233, 216, 219, 0.1)" },
        }}
      >
        <Link to={record.link} target="_blank">
          View in store
        </Link>
      </Button>
    </Box>
  );
}
