import { useEffect, useRef, useState } from "react";

import type { ExtractedStatement } from "@src/models/statement-extraction.model";

export const StatementImage = ({
  blob,
  regions = [],
  selected = [],
}: {
  blob: Blob;
  regions?: ExtractedStatement["regions"];
  selected?: number[];
}) => {
  const image = useRef<HTMLImageElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return (
    <div style={{ position: "relative", width: "100%", maxWidth: 850 }}>
      <img
        ref={image}
        alt="Original statement page 1"
        style={{ display: "block", width: "100%", height: "auto" }}
        onLoad={(event) =>
          setSize({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          })
        }
      />
      {size.width > 0 &&
        size.height > 0 &&
        selected.map((id) => {
          const region = regions[id];
          return region ? (
            <div
              key={id}
              aria-label={`Source region ${id + 1}`}
              style={{
                position: "absolute",
                pointerEvents: "none",
                border: "2px solid #1677ff",
                background: "#1677ff22",
                left: `${(region.box[0] / size.width) * 100}%`,
                top: `${(region.box[1] / size.height) * 100}%`,
                width: `${((region.box[2] - region.box[0]) / size.width) * 100}%`,
                height: `${((region.box[3] - region.box[1]) / size.height) * 100}%`,
              }}
            />
          ) : null;
        })}
    </div>
  );
};
