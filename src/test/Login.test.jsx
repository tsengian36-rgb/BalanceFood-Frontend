import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../auth/AuthContext.jsx";
import Login, { validateLogin } from "../pages/Login.jsx";

describe("validateLogin", () => {
  it("exige correo con formato válido y contraseña", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({ email: "Ingresa tu correo", password: "Ingresa tu contraseña" });
    expect(validateLogin({ email: "no-es-correo", password: "x" }).email).toMatch(/formato/);
    expect(validateLogin({ email: "ana@utem.cl", password: "Password123" })).toEqual({});
  });
});

describe("<Login />", () => {
  it("muestra los errores junto a cada campo y no llama a la API", async () => {
    global.fetch = vi.fn();
    render(
      <MemoryRouter>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>
    );

    await userEvent.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(screen.getByText("Ingresa tu correo")).toBeInTheDocument();
    expect(screen.getByText("Ingresa tu contraseña")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
});
