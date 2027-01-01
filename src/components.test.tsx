// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import NumberField from "./NumberField";
import PlayerBar from "./PlayerBar";
import type { Player, PlayerState } from "./player";
import ProfilesScreen from "./ProfilesScreen";

beforeAll(() => {
  // jsdom has no dialogs yet.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(cleanup);

function Field({ max = 7 }: { max?: number }) {
  const [value, setValue] = useState(3);
  return <NumberField label="First ayah" value={value} max={max} onChange={setValue} />;
}

test.each([
  ["5{Enter}", "5"],
  ["99{Enter}", "7"],
  ["0{Enter}", "1"],
  ["abc{Enter}", "3"],
  ["{Backspace}{Enter}", "3"],
])("typing %s in a number field gives %s", async (typed, result) => {
  render(<Field />);
  const input = screen.getByRole("textbox", { name: "First ayah" });
  await userEvent.click(input);
  await userEvent.clear(input);
  await userEvent.type(input, typed);
  expect(input).toHaveValue(result);
});

test("the - and + buttons stop at the limits", async () => {
  render(<Field max={4} />);
  await userEvent.click(screen.getByRole("button", { name: "First ayah: more" }));
  expect(screen.getByRole("button", { name: "First ayah: more" })).toBeDisabled();
});

const state = (part: Partial<PlayerState>): PlayerState => ({
  status: "idle",
  segment: null,
  passes: 3,
  error: "",
  ...part,
});

test("the player says whose turn it is", () => {
  const step = { end: 4, pass: 3, ayah: 2, rep: 1 };
  const segment = { step, kind: "husary" as const, gain: 0, start: 0 };
  render(
    <PlayerBar
      player={{} as Player}
      state={state({ status: "playing", segment })}
      onStart={() => false}
    />,
  );
  expect(screen.getByText(/Ayah 2 · Your turn/)).toBeInTheDocument();
  expect(screen.getByText("Pass 3 of 3")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();
});

test("play does not toggle twice when the start is handled elsewhere", async () => {
  const toggle = vi.fn();
  const player = { toggle } as unknown as Player;
  const { rerender } = render(<PlayerBar player={player} state={state({})} onStart={() => true} />);
  await userEvent.click(screen.getByRole("button", { name: "Play" }));
  expect(toggle).not.toHaveBeenCalled();
  rerender(<PlayerBar player={player} state={state({})} onStart={() => false} />);
  await userEvent.click(screen.getByRole("button", { name: "Play" }));
  expect(toggle).toHaveBeenCalledOnce();
});

function people(names: string[]) {
  const onChange = vi.fn();
  const onRemove = vi.fn();
  const list = names.map((name, color) => ({ id: name, name, color }));
  render(
    <ProfilesScreen
      profiles={{ list }}
      onChange={onChange}
      onRemove={onRemove}
      onLanguage={vi.fn()}
      onChoose={vi.fn()}
    />,
  );
  return { onChange, onRemove };
}

test("a person needs a name", async () => {
  const { onChange } = people(["Yusuf"]);
  await userEvent.click(screen.getByRole("button", { name: "Add a person" }));
  await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "   {Enter}");
  expect(onChange).not.toHaveBeenCalled();
  await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "Maryam{Enter}");
  expect(onChange.mock.calls[0][0].list.map((p: { name: string }) => p.name)).toEqual([
    "Yusuf",
    "Maryam",
  ]);
});

test("deleting asks first, and the last person cannot be deleted", async () => {
  const { onRemove } = people(["Yusuf", "Maryam"]);
  await userEvent.click(screen.getByRole("button", { name: "Edit Maryam" }));
  await userEvent.click(screen.getByRole("button", { name: "Delete this person" }));
  expect(onRemove).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Delete Maryam" }));
  expect(onRemove).toHaveBeenCalledWith({ list: [expect.objectContaining({ name: "Yusuf" })] }, "Maryam");
  cleanup();
  people(["Yusuf"]);
  await userEvent.click(screen.getByRole("button", { name: "Edit Yusuf" }));
  expect(screen.queryByRole("button", { name: "Delete this person" })).toBeNull();
});
