import { useEffect, useId, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import * as Slider from "@radix-ui/react-slider";
import "./sliderList.css";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import { useAppStore } from "../../../store/useAppStore";

export interface SliderListProps {
  item: any;
  onApply?: () => void;
}

const SliderList = (props: SliderListProps) => {
  const { t } = useTranslation();
  const renderBookFunc = useAppStore((s) => s.book.renderBookFunc);
  const scale = useAppStore((s) => s.reader.scale);
  const htmlBook = useAppStore((s) => s.reader.htmlBook);
  const currentBook = useAppStore((s) => s.book.currentBook);
  const handleMargin = useAppStore((s) => s.handleMargin);
  const handleScale = useAppStore((s) => s.handleScale);
  const [state, setState] = useState<Record<string, any>>({
    isTyping: false,
    inputValue: "",
    isEntered: false,
    fontSize: ConfigService.getReaderConfig("fontSize") || "17",
    scale: ConfigService.getReaderConfig("scale") || "1",
    letterSpacing: ConfigService.getReaderConfig("letterSpacing") || "0",
    paraSpacing: ConfigService.getReaderConfig("paraSpacing") || "0",
    brightness: ConfigService.getReaderConfig("brightness") || "1",
    margin: ConfigService.getReaderConfig("margin") || "0",
    pageGap: ConfigService.getReaderConfig("pageGap") || "60",
    readingRulerLineHeight:
      ConfigService.getReaderConfig("readingRulerLineHeight") || "3",
    readingRulerBackgroundOpacity:
      ConfigService.getReaderConfig("readingRulerBackgroundOpacity") || "0.6",
    speedReadingSpeed:
      ConfigService.getReaderConfig("speedReadingSpeed") || "300",
    autoScrollRate: ConfigService.getReaderConfig("autoScrollRate") || "0.5",
  });

  useEffect(() => {
    setState((prev) => ({ ...prev, scale: scale }));
  }, [scale]);

  const isPercentMode = () => props.item.mode === "scale";

  const getDisplayNumber = (value: string) => {
    if (!isPercentMode()) return value;
    const parsed = parseFloat(value);
    return Number.isNaN(parsed) ? value : String(Math.round(parsed * 100));
  };

  const getDisplayValue = (value: string) => {
    if (!isPercentMode()) return value;
    const parsed = parseFloat(value);
    return Number.isNaN(parsed) ? value : `${Math.round(parsed * 100)}%`;
  };

  const getClampedValue = (rawValue: string) => {
    const { minValue, maxValue } = props.item;
    let parsedValue = parseFloat(rawValue);
    const min = parseFloat(minValue);
    const max = parseFloat(maxValue);

    if (Number.isNaN(parsedValue)) {
      return state[props.item.mode];
    }

    parsedValue = Math.min(Math.max(parsedValue, min), max);
    // 页间距只能取偶数
    if (props.item.mode === "pageGap") {
      const rounded = Math.ceil(parsedValue);
      parsedValue = rounded % 2 === 0 ? rounded : rounded - 1;
    }
    return parsedValue.toString();
  };

  const applyValue = (mode: string, nextValue: string) => {
    setState((prev) => ({ ...prev, [mode]: nextValue }));
    ConfigService.setReaderConfig(mode, nextValue);

    if (mode === "scale") {
      handleScale(nextValue);
    }

    if (mode === "margin") {
      handleMargin(nextValue);
    }

    if (
      mode === "autoScrollRate" &&
      htmlBook &&
      ConfigService.getAllListConfig("autoReadingBooks").includes(
        currentBook.key
      )
    ) {
      htmlBook.rendition.autoScroll?.(parseFloat(nextValue), "yes");
      htmlBook.rendition.autoScrollPDF?.("yes");
    }
  };

  const handleRest = async (_mode: string) => {
    props.onApply?.();
    renderBookFunc();
  };
  const onValueChange = (
    event: any,
    mode: string,
    fromPercent: boolean = false
  ) => {
    let rawValue = event.target.value;
    if (isPercentMode() && fromPercent) {
      const parsed = parseFloat(rawValue);
      if (!Number.isNaN(parsed)) {
        rawValue = (parsed / 100).toString();
      }
    }
    const nextValue = getClampedValue(rawValue);
    event.target.value = nextValue;
    setState((prev) => ({ ...prev, inputValue: nextValue }));
    applyValue(mode, nextValue);
  };
  const updateValueByStep = (
    step: number,
    mode: string,
    direction: 1 | -1
  ) => {
    onValueChange(
      {
        target: {
          value: (parseFloat(state[mode]) + step * direction).toString(),
        },
      },
      mode
    );
  };
  const handleMinus = (step: number, mode: string) => {
    updateValueByStep(step, mode, -1);
  };
  const handleAdd = (step: number, mode: string) => {
    updateValueByStep(step, mode, 1);
  };

  const inputId = useId();
  const mode = props.item.mode;
  const numericValue = parseFloat(state[mode]);
  const commitTyped = (event: any) => {
    onValueChange(event, mode, true);
    setState((prev) => ({ ...prev, isTyping: false }));
    handleRest(mode);
  };

  return (
    <div className="font-size-setting reader-slider">
      <div className="reader-slider__head">
        <label className="reader-slider__label" htmlFor={inputId}>
          <Trans>{props.item.title}</Trans>
        </label>
        <span className="reader-slider__value">
          <input
            id={inputId}
            className="input-value reader-slider__input"
            value={
              state.isTyping ? state.inputValue : getDisplayNumber(state[mode])
            }
            type="number"
            inputMode="decimal"
            step={
              props.item.title === "Page width"
                ? "10"
                : props.item.title === "Brightness"
                  ? "0.1"
                  : "1"
            }
            onChange={(event) => {
              const fieldVal = event.target.value;
              // Typing again after Enter (still focused) keeps editing.
              setState((prev) => ({
                ...prev,
                isTyping: true,
                inputValue: fieldVal,
              }));
            }}
            onFocus={() => {
              setState((prev) => ({
                ...prev,
                isTyping: true,
                inputValue: getDisplayNumber(state[mode]),
              }));
            }}
            onBlur={(event) => {
              if (!state.isEntered) {
                if (!event.target.value) {
                  setState((prev) => ({ ...prev, isTyping: false }));
                  return;
                }
                commitTyped(event);
              } else {
                setState((prev) => ({ ...prev, isEntered: false }));
              }
            }}
            onKeyDown={(event: any) => {
              if (event.key === "Enter") {
                setState((prev) => ({ ...prev, isEntered: true }));
                if (!event.target.value) return;
                commitTyped(event);
              }
            }}
          />
          {isPercentMode() && <span aria-hidden="true">%</span>}
        </span>
      </div>
      <div className="reader-slider__row">
        <span className="reader-slider__bound" aria-hidden="true">
          {props.item.minLabel}
        </span>
        <Slider.Root
          className="reader-slider__root"
          min={parseFloat(props.item.minValue)}
          max={parseFloat(props.item.maxValue)}
          step={parseFloat(props.item.step) || 1}
          value={[Number.isNaN(numericValue) ? 0 : numericValue]}
          onValueChange={([next]) => {
            onValueChange({ target: { value: String(next) } }, mode);
          }}
          onValueCommit={() => {
            handleRest(mode);
          }}
        >
          <Slider.Track className="reader-slider__track">
            <Slider.Range className="reader-slider__range" />
          </Slider.Track>
          <Slider.Thumb
            className="reader-slider__thumb"
            aria-label={t(props.item.title)}
            aria-valuetext={getDisplayValue(state[mode])}
          />
        </Slider.Root>
        <span className="reader-slider__bound" aria-hidden="true">
          {props.item.maxLabel}
        </span>
      </div>
    </div>
  );
};

export default SliderList;
