import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { keccak256, toUtf8Bytes, ZeroAddress } from "ethers";
import VoterRegister from "./VoterRegister";

const mockPost = jest.fn();
jest.mock("../utils/api", () => ({
  api: { post: (...args) => mockPost(...args) },
  apiError: (e) => e.message,
}));

const mockRegisterVoter = jest.fn();
mockRegisterVoter.estimateGas = jest.fn().mockResolvedValue(100000n);
const mockRegOwner = jest.fn();
let mockAccount = "0x123";
const mockContract = {
  registerVoter: mockRegisterVoter,
  regNumberOwner: mockRegOwner,
  getVoter: jest.fn().mockResolvedValue(["", "0x", false, false, false]),
};

jest.mock("../contexts/Web3Context", () => ({
  useWeb3: () => ({
    voterAccount: mockAccount,
    voterContract: mockAccount ? mockContract : null,
    connectVoterWallet: jest.fn(),
    connectingRole: null,
    error: null,
  }),
}));

const renderPage = () => render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><VoterRegister /></MemoryRouter>);
const fill = (name, reg) => {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: name } });
  fireEvent.change(screen.getByLabelText("Registration number"), { target: { value: reg } });
  fireEvent.click(screen.getByRole("button", { name: /Register to vote/ }));
};

describe("VoterRegister", () => {
  beforeEach(() => {
    mockAccount = "0x123";
    mockRegisterVoter.mockReset().mockResolvedValue({ wait: jest.fn().mockResolvedValue({ status: 1 }) });
    mockRegOwner.mockReset().mockResolvedValue(ZeroAddress);
    mockPost.mockReset().mockResolvedValue({ data: { ok: true } });
    localStorage.clear();
  });

  test("registers with the hashed registration number and sends it to the backend", async () => {
    renderPage();
    fill("  Ada   Lovelace ", "c026-01-0729/2023");

    await waitFor(() => expect(mockRegisterVoter).toHaveBeenCalled());
    const [sentName, sentHash] = mockRegisterVoter.mock.calls[0];
    expect(sentName).toBe("Ada Lovelace");
    expect(sentHash).toBe(keccak256(toUtf8Bytes("C026-01-0729/2023")));

    expect(await screen.findByText("You're registered!")).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledWith("/voters/0x123/reg-number", { regNumber: "C026-01-0729/2023" });
    expect(localStorage.length).toBe(0);
  });

  test("requires a first and last name", async () => {
    renderPage();
    fill("Ada", "C026-01-0729/2023");
    expect(await screen.findByText("Enter at least your first and last name.")).toBeInTheDocument();
    expect(mockRegisterVoter).not.toHaveBeenCalled();
  });

  test("rejects a registration number that is already taken", async () => {
    mockRegOwner.mockResolvedValue("0x00000000000000000000000000000000000000aa");
    renderPage();
    fill("Ada Lovelace", "C026-01-0729/2023");
    expect(await screen.findByText(/already registered/)).toBeInTheDocument();
    expect(mockRegisterVoter).not.toHaveBeenCalled();
  });

  test("keeps the registration number for retry when the backend is down", async () => {
    mockPost.mockRejectedValue(new Error("Network Error"));
    renderPage();
    fill("Ada Lovelace", "C026-01-0729/2023");
    expect(await screen.findByText(/couldn't be sent to the election office/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry sending registration number" })).toBeInTheDocument();
    expect(localStorage.length).toBe(1);
  });

  test("register button is disabled until a wallet is connected", () => {
    mockAccount = null;
    renderPage();
    expect(screen.getByRole("button", { name: "Connect wallet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Register to vote/ })).toBeDisabled();
  });
});
