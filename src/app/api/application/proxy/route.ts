import { NextRequest } from "next/server";
import {
  GET as proxyGet,
  POST as proxyPost,
  PUT as proxyPut,
  PATCH as proxyPatch,
  DELETE as proxyDelete,
} from "./[...path]/route";

export const dynamic = "force-dynamic";

const emptyCtx = { params: Promise.resolve({ path: [] as string[] }) };

export async function GET(req: NextRequest) {
  return proxyGet(req, emptyCtx);
}

export async function POST(req: NextRequest) {
  return proxyPost(req, emptyCtx);
}

export async function PUT(req: NextRequest) {
  return proxyPut(req, emptyCtx);
}

export async function PATCH(req: NextRequest) {
  return proxyPatch(req, emptyCtx);
}

export async function DELETE(req: NextRequest) {
  return proxyDelete(req, emptyCtx);
}
