import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { RoleGate, homePathFor } from "../auth/guards.jsx";
import * as AuthModule from "../auth/AuthContext.jsx";

function renderAs(role) {
  vi.spyOn(AuthModule, "useAuth").mockReturnValue({ user: role ? { id: 1, name: "X", role } : null });
  return render(
    <MemoryRouter>
      <RoleGate roles={["admin"]} fallback={<span>sin acceso</span>}>
        <button type="button">Eliminar campus</button>
      </RoleGate>
    </MemoryRouter>
  );
}

describe("RoleGate", () => {
  afterEach(() => vi.restoreAllMocks());

  it("muestra la acción al administrador", () => {
    renderAs("admin");
    expect(screen.getByRole("button", { name: "Eliminar campus" })).toBeInTheDocument();
  });

  it("la oculta a un estudiante", () => {
    renderAs("student");
    expect(screen.queryByRole("button", { name: "Eliminar campus" })).not.toBeInTheDocument();
    expect(screen.getByText("sin acceso")).toBeInTheDocument();
  });
});

describe("homePathFor", () => {
  it("lleva a cada rol a su inicio", () => {
    expect(homePathFor(null)).toBe("/explorar");
    expect(homePathFor({ role: "student" })).toBe("/panel");
    expect(homePathFor({ role: "merchant" })).toBe("/mis-locales");
    expect(homePathFor({ role: "admin" })).toBe("/mis-locales");
  });
});
