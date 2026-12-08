"use client";

import { useActionState } from "react";
import { submitPassword } from "../actions";

const initialState = {};

export function PasswordForm({ challenge }) {
  const [state, formAction] = useActionState(submitPassword, initialState);
  const error = state.error;

  return (
    <>
      <p
        className="error"
        id="autofill-blocked"
        role="alert"
        style={{ display: "none" }}
      />

      {error ? (
        <p className="error" id="error">
          {error}
        </p>
      ) : null}

      <form action={formAction} data-manual-challenge={challenge}>
        <input type="hidden" name="human_verified" defaultValue="" />

        <label htmlFor="password">Password</label>
        <input
          type="password"
          id="password"
          name="password"
          required
          autoFocus
          autoComplete="off"
          readOnly
          data-lpignore="true"
          data-1p-ignore="true"
          data-form-type="other"
        />
        <button type="submit" id="login">
          Login
        </button>
      </form>
    </>
  );
}
