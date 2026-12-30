import type { ProviderInstanceId } from "@loop/contracts";
import { LegendList, type LegendListRef } from "@legendapp/list/react";
import { type RefObject, useMemo } from "react";
import { ChevronRightIcon } from "lucide-react";
import { ModelListRow } from "../ModelListRow";
import { modelPickerModelKey } from "../modelPickerKeys";
import { isModelPickerNewModel } from "../modelPickerModelHighlights";
import { ComboboxItem, ComboboxListVirtualized } from "../../ui/combobox";
import { cn } from "~/lib/utils";
import { providerModelKey } from "../../../modelOrdering";
import type { ModelPickerItem, ModelPickerLegacySection } from "./modelPickerItems";

function ModelListSeparator() {
  return <div className="h-0.5" />;
}

// Rendered inline rather than as a component so a recycled list slot holds the
// ComboboxItem directly.
function renderLegacyModelsRow(
  modelKey: string,
  index: number,
  legacySection: ModelPickerLegacySection,
) {
  return (
    <ComboboxItem
      hideIndicator
      index={index}
      value={modelKey}
      aria-expanded={legacySection.isExpanded}
      className="group w-full cursor-pointer rounded-md px-2 py-1"
      contentClassName="flex w-full items-center gap-3"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13px] leading-5">
        Legacy models
        <span className="text-muted-foreground text-xs tabular-nums">{legacySection.legacyModels.length}</span>
      </div>
      <ChevronRightIcon
        className={cn("size-4 transition-transform", legacySection.isExpanded && "rotate-90")}
      />
    </ComboboxItem>
  );
}

export function ModelPickerList(props: {
  modelListRef: RefObject<LegendListRef | null>;
  filteredItemKeys: string[];
  filteredModelByKey: ReadonlyMap<string, ModelPickerItem>;
  legacySection: ModelPickerLegacySection | null;
  favoritesSet: ReadonlySet<string>;
  activeInstanceId: ProviderInstanceId;
  model: string;
  modelJumpLabelByKey: ReadonlyMap<string, string>;
  getModelDisabledReason:
    | ((instanceId: ProviderInstanceId, model: string) => string | null)
    | undefined;
  onToggleFavorite: (instanceId: ProviderInstanceId, model: string) => void;
  showTopScrollFade: boolean;
  showBottomScrollFade: boolean;
  onScrollFadesChange: () => void;
}) {
  const { legacySection, favoritesSet, filteredModelByKey, getModelDisabledReason } = props;
  const mixesAgents = new Set([...filteredModelByKey.values()].map((model) => model.instanceId)).size > 1;
  // What a row shows beyond its own model: the list redraws the rows it recycles when this changes.
  const rowContext = useMemo(() => ({ favoritesSet, mixesAgents }), [favoritesSet, mixesAgents]);
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden pr-px">
      <ComboboxListVirtualized className="size-full min-w-0 p-0 not-empty:p-0">
        <LegendList<string>
          ref={props.modelListRef}
          data={props.filteredItemKeys}
          extraData={rowContext}
          keyExtractor={(modelKey) => modelKey}
          renderItem={({ item: modelKey, index }) => {
            if (legacySection?.key === modelKey) {
              return renderLegacyModelsRow(modelKey, index, legacySection);
            }
            const model = filteredModelByKey.get(modelKey);
            if (!model) {
              return null;
            }
            const disabledReason = getModelDisabledReason?.(model.instanceId, model.slug) ?? null;
            return (
              <ModelListRow
                key={modelKey}
                index={index}
                model={model}
                instanceId={model.instanceId}
                driverKind={model.driverKind}
                providerDisplayName={model.instanceDisplayName}
                providerAccentColor={model.instanceAccentColor}
                isFavorite={favoritesSet.has(providerModelKey(model.instanceId, model.slug))}
                isSelected={modelKey === modelPickerModelKey(props.activeInstanceId, props.model)}
                showProvider={mixesAgents}
                showNewBadge={isModelPickerNewModel(model.driverKind, model.slug)}
                jumpLabel={props.modelJumpLabelByKey.get(modelKey) ?? null}
                disabledReason={disabledReason}
                onToggleFavorite={() => props.onToggleFavorite(model.instanceId, model.slug)}
              />
            );
          }}
          estimatedItemSize={30}
          drawDistance={480}
          recycleItems
          contentContainerClassName="pl-2 pr-px"
          ItemSeparatorComponent={ModelListSeparator}
          onLayout={props.onScrollFadesChange}
          onScroll={props.onScrollFadesChange}
          className={cn(
            "model-picker-list h-full overflow-x-hidden overscroll-y-contain py-1.5 [--fade-size:1.5rem]",
            props.showTopScrollFade && "model-picker-list-scroll-fade-top",
            props.showBottomScrollFade && "model-picker-list-scroll-fade-bottom",
          )}
        />
      </ComboboxListVirtualized>
    </div>
  );
}
