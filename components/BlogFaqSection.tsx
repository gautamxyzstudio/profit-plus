import React from "react";
import Accordion, { AccordionItemData } from "@/components/Accordion";
import { BlogFaqItem } from "@/app/lib/blogFaq";

interface BlogFaqSectionProps {
  faqs: BlogFaqItem[];
  title?: string;
  compact?: boolean;
}

export default function BlogFaqSection({
  faqs,
  title = "Frequently Asked Questions",
  compact = false,
}: BlogFaqSectionProps) {
  if (!faqs || faqs.length === 0) return null;

  const accordionItems: AccordionItemData[] = faqs.map((faq, index) => ({
    id: faq.id || `blog-faq-${index + 1}`,
    question: faq.question,
    answer: faq.answer,
  }));

  return (
    <section
      aria-label={title}
      className={compact ? "mt-8 w-full text-left" : "mt-12 w-full text-left"}
    >
      <h2
        className={
          compact
            ? "font-outfit font-bold text-xl sm:text-2xl text-[#1e293b] tracking-tight mb-4"
            : "font-manrope font-bold text-[24px] sm:text-[30px] leading-[1.35] text-[#1e293b] tracking-tight mb-6"
        }
      >
        {title}
      </h2>

      <Accordion
        items={accordionItems}
        allowMultiple={false}
        className={compact ? "space-y-2.5" : "space-y-3.5"}
        itemClassName="rounded-[14px] sm:rounded-[16px] border border-zinc-200/90 bg-white transition-all duration-200 overflow-hidden shadow-xs hover:border-[#199250]/50"
        headerClassName={
          compact
            ? "w-full text-left px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#199250] transition-colors"
            : "w-full text-left px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#199250] transition-colors"
        }
        titleClassName={
          compact
            ? "font-outfit font-bold text-sm sm:text-base text-[#111827] leading-snug tracking-tight"
            : "font-outfit font-bold text-base sm:text-[18px] md:text-[19px] text-[#111827] leading-snug tracking-tight"
        }
        contentClassName={
          compact
            ? "px-4 sm:px-5 pb-4 pt-1 text-[#334155] font-manrope text-xs sm:text-sm leading-relaxed whitespace-pre-line"
            : "px-5 sm:px-6 pb-5 pt-1 text-[#334155] font-manrope text-[15px] sm:text-[17px] leading-relaxed whitespace-pre-line"
        }
        iconClassName="shrink-0 w-6 h-6 flex items-center justify-center text-[#199250] transition-transform duration-300"
      />
    </section>
  );
}
