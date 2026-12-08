"use client";

import { useActionState } from "react";
import { submitUserId } from "./actions";

const initialState = {};

export function Step1Form({ challenge }) {
  const [state, formAction] = useActionState(submitUserId, initialState);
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

        <label htmlFor="user_id">User ID</label>
        <input
          type="text"
          id="user_id"
          name="user_id"
          required
          autoFocus
          autoComplete="off"
          readOnly
          data-lpignore="true"
          data-1p-ignore="true"
          data-form-type="other"
        />
        <button type="submit" id="next">
          Next
        </button>
      </form>
    </>
  );
}
