import { NextResponse } from "next/server";
import { AppError, toErrorResponse } from "@/lib/api-error";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import { formatZodValidationError } from "@/lib/schemas/common";
import {
  CommunityProposalCreateSchema,
  CommunityProposalReviewSchema,
} from "@/lib/schemas/community";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const actor = await getActorContext(request);
    const repo = getRepository();
    const proposals = await repo.listProposals(actor, slug);
    return NextResponse.json({ proposals });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = CommunityProposalCreateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Proposition communautaire invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const proposal = await repo.createProposal(actor, slug, parsed.data);
    return NextResponse.json({ proposal }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const actor = await getActorContext(request);
    const body: unknown = await request.json().catch(() => null);
    const parsed = CommunityProposalReviewSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Décision sur la proposition invalide.",
        formatZodValidationError(parsed.error),
      );
    }

    const repo = getRepository();
    const proposal = await repo.reviewProposal(
      actor,
      slug,
      parsed.data.proposalId,
      parsed.data.decision,
    );
    return NextResponse.json({ proposal });
  } catch (error) {
    return toErrorResponse(error);
  }
}
