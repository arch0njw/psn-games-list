# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Node.js web app to list PSN (PlayStation Network) games, sortable by purchase date and filterable. The app fetches the user's game library and transaction history from PlayStation Network, merges them, and presents them in a sortable, filterable UI.

## Stack

- **Monorepo:** pnpm workspaces with three packages: `server`, `client`, `shared`
- **Server:** Express 5, TypeScript, `psn-api`, `node-cache`, `zod`
- **Client:** React 18, Vite, Tailwind CSS v4, TanStack Query, TanStack Table, React Router v6
- **Shared:** TypeScript type definitions only (`PsnTitle`, `GameRecord`)
- **Testing:** Vitest across all packages, `msw` for HTTP mocking, `@testing-library/react` for components, `supertest` for API routes

## Commands

| Command | Description |
|---|---|
| `pnpm install` | Install all dependencies (run from repo root) |
| `pnpm dev` | Start server and client in development mode |
| `pnpm build` | Build all packages |
| `pnpm test` | Run all tests |
| `pnpm typecheck` | TypeScript type check across all packages |

Server runs on `PORT` from `.env` (default 3001). Client runs on Vite dev server (default 5173).

## Authentication

PSN auth uses NPSSO tokens. The user obtains their token via an in-app guided flow (the app directs them to log in at `store.playstation.com`, then paste the `npsso` cookie value into the app). The token is submitted to `POST /api/auth/npsso`