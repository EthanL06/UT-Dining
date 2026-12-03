import type { DiningHall } from '@/lib/blog/hours';
import type { PostBody as Body, Step } from '@/lib/blog/types';
import { DiningHallGuide } from './DiningHallGuide';
import { StepVisual } from './StepVisual';

function StepCard({ step, number }: { step: Step; number: number | null }) {
  return (
    <section className="bg-tile flex flex-wrap items-center gap-10 rounded-[28px] p-7 md:gap-12 md:p-11">
      <div className="min-w-0 flex-[1_1_300px]">
        {number !== null && (
          <div className="bg-accent flex size-10 items-center justify-center rounded-full font-bold text-white">
            {number}
          </div>
        )}
        <h2
          className={`text-[26px] leading-[1.1] font-bold tracking-tight md:text-[30px] ${number !== null ? 'mt-4.5' : ''}`}
        >
          {step.title}
        </h2>
        {step.body && <p className="text-muted mt-3 text-[17px] leading-normal">{step.body}</p>}
      </div>
      {step.visual && (
        <div className="flex min-w-0 flex-[1_1_300px] justify-center">
          <StepVisual visual={step.visual} />
        </div>
      )}
    </section>
  );
}

export function PostBody({ body, halls }: { body: Body; halls: DiningHall[] }) {
  switch (body.kind) {
    case 'steps':
      return (
        <div className="grid gap-4">
          {body.steps.map((step, index) => (
            <StepCard key={step.title} step={step} number={body.numbered ? index + 1 : null} />
          ))}
        </div>
      );
    case 'diningHalls':
      return <DiningHallGuide halls={halls} notes={body.halls} />;
  }
}
