import { useLayoutEffect, useRef } from "react";

/** A ref with the value of the last render, for callbacks that live longer. */
export const useLatest = <T>(value: T) => {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
};
