import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { recordError } from "@/lib/server-observability";

const BACKEND_API_URL = process.env.BACKEND_API_URL;
const BACKEND_API_BEARER_TOKEN = process.env.BACKEND_API_BEARER_TOKEN;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ pincode: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { pincode } = await params;
    if (!/^\d{6}$/.test(pincode)) {
      return NextResponse.json({ error: "Invalid pincode" }, { status: 400 });
    }

    const response = await fetch(`${BACKEND_API_URL}/pincodes/${pincode}`, {
      headers: { Authorization: `Bearer ${BACKEND_API_BEARER_TOKEN}` },
    });
    return NextResponse.json(await response.json(), {
      status: response.status,
    });
  } catch (error) {
    await recordError(error, "pincode_check_proxy");
    return NextResponse.json(
      { error: "Could not check this pincode right now" },
      { status: 503 },
    );
  }
}
