import { startTransition, type FormEvent } from "react";

/**
 * React empties a form after its action runs, even when the action returned an
 * error. Use this as onSubmit so that people keep what they typed and ticked.
 */
export function submitWithoutReset(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  };
}
