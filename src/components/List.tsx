import React from "react";
import { Rect } from "react-tela";
import { COLORS } from "../lib/colors";
import { ListElement, type ListElementModel } from "./ListElement";
import { useSpringNumber } from "../animation";

interface ListProps {
  x: number;
  top: number;
  width: number;
  rowHeight: number;
  visibleCount: number;
  items: ListElementModel[];
  selectedIndex: number;
  isFocused?: boolean;
  scrollOffset: number;
  onItemTouchStart?: (index: number) => void;
  onItemMouseEnter?: (index: number) => void;
}

export function List({
  x,
  top,
  width,
  rowHeight,
  visibleCount,
  items,
  selectedIndex,
  isFocused = true,
  scrollOffset,
  onItemTouchStart,
  onItemMouseEnter,
}: ListProps) {
  const animatedOffset = useSpringNumber(scrollOffset, {
    stiffness: 320,
    damping: 36,
    precision: 0.001,
  });
  const firstVisibleIndex = Math.floor(animatedOffset);
  const firstRenderIndex = Math.max(0, firstVisibleIndex - 1);
  const lastRenderIndex = Math.min(
    items.length,
    Math.ceil(animatedOffset + visibleCount) + 1,
  );
  const visibleItems = items.slice(firstRenderIndex, lastRenderIndex);

  const showScrollbar = items.length > visibleCount;
  const listHeight = rowHeight * visibleCount;
  const scrollbarThumbHeight = Math.max(
    24,
    (visibleCount / Math.max(1, items.length)) * listHeight,
  );
  const scrollbarThumbY =
    top +
    (animatedOffset / Math.max(1, items.length - visibleCount)) *
      (listHeight - scrollbarThumbHeight);

  return (
    <>
      {visibleItems.map((item, i) => {
        const absoluteIndex = firstRenderIndex + i;
        const rowY = top + (absoluteIndex - animatedOffset) * rowHeight;
        return (
          <ListElement
            key={item.id}
            x={x}
            y={rowY}
            width={width}
            height={rowHeight}
            isSelected={isFocused && absoluteIndex === selectedIndex}
            onTouchStart={() => onItemTouchStart?.(absoluteIndex)}
            onMouseEnter={() => onItemMouseEnter?.(absoluteIndex)}
            {...item}
          />
        );
      })}

      {showScrollbar && (
        <>
          <Rect
            x={x + width + 8}
            y={top}
            width={4}
            height={listHeight}
            fill={COLORS.gray[700]}
          />
          <Rect
            x={x + width + 8}
            y={scrollbarThumbY}
            width={4}
            height={scrollbarThumbHeight}
            fill={COLORS.gray[500]}
          />
        </>
      )}
    </>
  );
}
