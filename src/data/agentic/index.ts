/**
 * Every agentic problem, from the agentic system design notes: the 20 AI
 * questions (Q1 to Q20) and the 26 agentic problems (P1 to P26). Each lives
 * in its own file under ./problems and is built with defineAgentic. The
 * import block is regenerated from that folder; do not edit it by hand.
 */

import type { AgenticEntry } from "./define";
import type { AgenticStage } from "@/types/problem";

// BEGIN generated imports
import p01_text_to_sql_analyst_inside from "./problems/p01-text-to-sql-analyst-inside";
import p02_enterprise_knowledge_assistant_for_500 from "./problems/p02-enterprise-knowledge-assistant-for-500";
import p03_deep_research_agent_with_cited from "./problems/p03-deep-research-agent-with-cited";
import p04_legal_matter_assistant_with_ethical from "./problems/p04-legal-matter-assistant-with-ethical";
import p05_refund_agent from "./problems/p05-refund-agent";
import p06_airline_disruption_rebooking_agent from "./problems/p06-airline-disruption-rebooking-agent";
import p07_invoice_to_pay_agent_that from "./problems/p07-invoice-to-pay-agent-that";
import p08_browser_agent_across_900_portals from "./problems/p08-browser-agent-across-900-portals";
import p09_procurement_agent_negotiating_with_supplier from "./problems/p09-procurement-agent-negotiating-with-supplier";
import p10_coding_agent_that_opens_pull from "./problems/p10-coding-agent-that-opens-pull";
import p11_sre_on_call_agent_with from "./problems/p11-sre-on-call-agent-with";
import p12_soc_analyst_agent_where_attackers from "./problems/p12-soc-analyst-agent-where-attackers";
import p13_personal_assistant_with_inbox_calendar from "./problems/p13-personal-assistant-with-inbox-calendar";
import p14_ai_tutor_for_9_million from "./problems/p14-ai-tutor-for-9-million";
import p15_hospital_discharge_and_medication_agent from "./problems/p15-hospital-discharge-and-medication-agent";
import p16_insurance_claims_agent_with_photos from "./problems/p16-insurance-claims-agent-with-photos";
import p17_hiring_screener_under_fairness_law from "./problems/p17-hiring-screener-under-fairness-law";
import p18_outbound_voice_agent_at_4 from "./problems/p18-outbound-voice-agent-at-4";
import p19_water_utility_operations_agent_with from "./problems/p19-water-utility-operations-agent-with";
import p20_offline_field_technician_copilot_on from "./problems/p20-offline-field-technician-copilot-on";
import p21_long_term_memory_service_for from "./problems/p21-long-term-memory-service-for";
import p22_agent_observability_and_evaluation_platform from "./problems/p22-agent-observability-and-evaluation-platform";
import p23_enterprise_ai_gateway_and_agent from "./problems/p23-enterprise-ai-gateway-and-agent";
import p24_secure_sandbox_service_for_agent from "./problems/p24-secure-sandbox-service-for-agent";
import p25_durable_run_engine_for_millions from "./problems/p25-durable-run-engine-for-millions";
import p26_platform_where_customers_build_their from "./problems/p26-platform-where-customers-build-their";
import q01_document_q_a_for_a from "./problems/q01-document-q-a-for-a";
import q02_a_support_agent_that_can from "./problems/q02-a-support-agent-that-can";
import q03_a_coding_assistant_that_indexes from "./problems/q03-a-coding-assistant-that-indexes";
import q04_a_voice_agent_that_replies from "./problems/q04-a-voice-agent-that-replies";
import q05_extract_fields_from_100k_invoices from "./problems/q05-extract-fields-from-100k-invoices";
import q06_multi_tenant_rag_where_customers from "./problems/q06-multi-tenant-rag-where-customers";
import q07_an_eval_and_release_process from "./problems/q07-an-eval-and-release-process";
import q08_rate_limits_for_an_llm from "./problems/q08-rate-limits-for-an-llm";
import q09_model_bill_tripled_overnight_design from "./problems/q09-model-bill-tripled-overnight-design";
import q10_your_main_model_provider_goes from "./problems/q10-your-main-model-provider-goes";
import q11_an_agent_that_browses_the from "./problems/q11-an-agent-that-browses-the";
import q12_search_over_1b_product_images from "./problems/q12-search-over-1b-product-images";
import q13_send_the_5_of_outputs from "./problems/q13-send-the-5-of-outputs";
import q14_keep_an_assistant_s_knowledge from "./problems/q14-keep-an-assistant-s-knowledge";
import q15_log_enough_to_replay_any from "./problems/q15-log-enough-to-replay-any";
import q16_a_meeting_notetaker_that_works from "./problems/q16-a-meeting-notetaker-that-works";
import q17_a_b_test_two_models from "./problems/q17-a-b-test-two-models";
import q18_from_a_hosted_api_to from "./problems/q18-from-a-hosted-api-to";
import q19_run_the_ai_layer_of from "./problems/q19-run-the-ai-layer-of";
import q20_an_ai_feature_i_d from "./problems/q20-an-ai-feature-i-d";

const ENTRIES: AgenticEntry[] = [p01_text_to_sql_analyst_inside, p02_enterprise_knowledge_assistant_for_500, p03_deep_research_agent_with_cited, p04_legal_matter_assistant_with_ethical, p05_refund_agent, p06_airline_disruption_rebooking_agent, p07_invoice_to_pay_agent_that, p08_browser_agent_across_900_portals, p09_procurement_agent_negotiating_with_supplier, p10_coding_agent_that_opens_pull, p11_sre_on_call_agent_with, p12_soc_analyst_agent_where_attackers, p13_personal_assistant_with_inbox_calendar, p14_ai_tutor_for_9_million, p15_hospital_discharge_and_medication_agent, p16_insurance_claims_agent_with_photos, p17_hiring_screener_under_fairness_law, p18_outbound_voice_agent_at_4, p19_water_utility_operations_agent_with, p20_offline_field_technician_copilot_on, p21_long_term_memory_service_for, p22_agent_observability_and_evaluation_platform, p23_enterprise_ai_gateway_and_agent, p24_secure_sandbox_service_for_agent, p25_durable_run_engine_for_millions, p26_platform_where_customers_build_their, q01_document_q_a_for_a, q02_a_support_agent_that_can, q03_a_coding_assistant_that_indexes, q04_a_voice_agent_that_replies, q05_extract_fields_from_100k_invoices, q06_multi_tenant_rag_where_customers, q07_an_eval_and_release_process, q08_rate_limits_for_an_llm, q09_model_bill_tripled_overnight_design, q10_your_main_model_provider_goes, q11_an_agent_that_browses_the, q12_search_over_1b_product_images, q13_send_the_5_of_outputs, q14_keep_an_assistant_s_knowledge, q15_log_enough_to_replay_any, q16_a_meeting_notetaker_that_works, q17_a_b_test_two_models, q18_from_a_hosted_api_to, q19_run_the_ai_layer_of, q20_an_ai_feature_i_d];
// END generated imports

const STAGE_ORDER: AgenticStage[] = ["read-only", "acting", "production", "people", "real-time", "building-block", "capstone"];

/** "Q4" → [0, 4], "P12" → [1, 12], so questions come before problems. */
function sourceKey(source: string): [number, number] {
  return [source.startsWith("Q") ? 0 : 1, Number(source.slice(1))];
}

export const AGENTIC: AgenticEntry[] = [...ENTRIES].sort((a, b) => {
    const sa = STAGE_ORDER.indexOf(a.problem.agentic!.stage);
    const sb = STAGE_ORDER.indexOf(b.problem.agentic!.stage);
    if (sa !== sb) return sa - sb;
    const [ka, na] = sourceKey(a.spec.source);
    const [kb, nb] = sourceKey(b.spec.source);
    return ka - kb || na - nb;
  });

export const STAGE_TIERS: { stage: AgenticStage; name: string; description: string }[] = [
  { stage: "read-only", name: "Agentic 1: Agents that only read", description: "RAG, search and answers grounded in your data" },
  { stage: "acting", name: "Agentic 2: Agents that act", description: "Tools that change the outside world: approvals, ledgers, policy" },
  { stage: "production", name: "Agentic 3: Production access", description: "Agents with engineering and production access" },
  { stage: "people", name: "Agentic 4: People at stake", description: "Health, hiring, children and money: oversight and fairness" },
  { stage: "real-time", name: "Agentic 5: Real time and physical", description: "Voice, offline and the physical world" },
  { stage: "building-block", name: "Agentic 6: Building blocks", description: "The platforms agents run on: memory, gateways, sandboxes, evals" },
  { stage: "capstone", name: "Agentic 7: Capstone", description: "A platform for customer-built agents" },
];
