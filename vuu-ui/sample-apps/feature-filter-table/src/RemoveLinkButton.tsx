import type { DataSource } from "@vuu-ui/vuu-data-types";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { useEffect, useState } from "react";

/** Removes the table's visual link. Shown only while the table has one. */
export const RemoveLinkButton = ({
  dataSource,
}: {
  dataSource: DataSource;
}) => {
  const [isLinked, setIsLinked] = useState(false);

  useEffect(() => {
    const handleLinkCreated = () => setIsLinked(true);
    const handleLinkRemoved = () => setIsLinked(false);
    setIsLinked(dataSource.visualLink !== undefined);
    dataSource.on("visual-link-created", handleLinkCreated);
    dataSource.on("visual-link-removed", handleLinkRemoved);
    return () => {
      dataSource.removeListener("visual-link-created", handleLinkCreated);
      dataSource.removeListener("visual-link-removed", handleLinkRemoved);
    };
  }, [dataSource]);

  return isLinked ? (
    <IconButton
      appearance="transparent"
      aria-label="Remove link"
      data-embedded
      icon="link"
      onClick={() => {
        dataSource.visualLink = undefined;
      }}
      sentiment="neutral"
    />
  ) : null;
};
