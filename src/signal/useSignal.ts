import { useEffect, useState } from "react";
import type { Resource } from "./types";
import { errorMessage } from "./api";

// Each source owns its loading/error state. A failed API never clears unrelated data.
export function useResource<T>(
  key: string,
  load: () => Promise<T>,
): Resource<T> {
  const [state, setState] = useState<Resource<T>>({ loading: true });
  useEffect(() => {
    let active = true;
    setState({ loading: true });
    load()
      .then((data) => {
        if (active)
          setState({
            data,
            loading: false,
            updatedAt: new Date().toISOString(),
          });
      })
      .catch((error) => {
        if (active) setState({ loading: false, error: errorMessage(error) });
      });
    return () => {
      active = false;
    };
    // key is the complete identity of the request, including refresh generation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
