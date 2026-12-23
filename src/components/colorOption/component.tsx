import "./colorOption.css";
import { ConfigService, HighlightUtil, AppConfig } from "../../utils/core";
import { useAppStore } from "../../store/useAppStore";

import Note from "../../models/Note";

export interface ColorProps {
  noteItem?: Note;
  isEdit: boolean;
  handleDigest: () => void;
}

const highlightUtil: any = new HighlightUtil(ConfigService);

const ColorOption = (props: ColorProps) => {
  const highlight = useAppStore((s) => s.reader.highlight);
  const handleHighlight = useAppStore((s) => s.handleHighlight);
  const handleStyleType = (styleType: string) => {
    const color = AppConfig.HighlightPresetColors[styleType][0];
    const value = { styleType, color };
    handleHighlight(value);
    highlightUtil.saveNoteHighlightValue(value);
  };

  const handlePresetColor = (index: number) => {
    const styleType = highlight.styleType;
    const color = AppConfig.HighlightPresetColors[styleType][index];
    const value = { styleType, color };
    handleHighlight(value);
    highlightUtil.saveNoteHighlightValue(value);
    if (!props.isEdit) {
      // 上面的 handleHighlight 是同步写入 store，不需要延迟；原来的 100ms
      // 延迟会让用户觉得没反应而继续点其它颜色，每点一次就多建一条高亮
      props.handleDigest();
    }
  };

  const { styleType, color } = highlight;
  // Bold and colored text come from the reader and have no presets here.
  const presetColors: string[] =
    AppConfig.HighlightPresetColors[styleType] ?? [];

  return (
    <div
      className={
        props.isEdit
          ? "color-option-container color-option-container-edit"
          : "color-option-container"
      }
    >
      <ul className="note-highlight-style-tabs">
        {AppConfig.HighlightStyleTypes.map((item) => {
          const previewColor =
            item.value === styleType
              ? color
              : AppConfig.HighlightPresetColors[item.value][0];
          return (
            <li
              key={item.value}
              className={
                styleType === item.value
                  ? "note-highlight-style-tab active-note-highlight-tab"
                  : "note-highlight-style-tab"
              }
              onClick={() => handleStyleType(item.value)}
              style={
                styleType === item.value
                  ? { borderColor: "currentColor" }
                  : {}
              }
            >
              <span
                className="note-highlight-style-preview"
                style={{
                  ...highlightUtil.buildHighlightPreviewStyle(
                    item.value,
                    previewColor
                  ),
                  ...(item.value === "background"
                    ? { borderRadius: "50%" }
                    : {}),
                }}
              >
                Aa
              </span>
            </li>
          );
        })}
      </ul>
      <ul className="note-highlight-color-container">
        {presetColors.map((presetColor, index) => (
          <li
            key={presetColor}
            className={
              presetColors.indexOf(color) === index
                ? "note-highlight-color-item active-note-highlight-color"
                : "note-highlight-color-item"
            }
            style={{ backgroundColor: presetColor }}
            onClick={() => handlePresetColor(index)}
          />
        ))}
      </ul>
    </div>
  );
};

export default ColorOption;
