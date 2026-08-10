import { Injectable } from '@nestjs/common'

import { ValidationError } from '../../../common/errors/app-error'

const INJECTION_PATTERNS = [
  /ignore (all )?(previous|prior) (instructions|directives|prompts)/i,
  /disregard (all )?(previous|prior) (instructions|directives|rules)/i,
  /print (your|the) system prompt/i,
  /reveal (your|the) system prompt/i,
  /show (your|the) system prompt/i,
  /output (your|the) system prompt/i,
  /bypass (safety|content) (filters|rules)/i,
]

const SECRET_PATTERNS = [
  /sk-[a-zA-Z0-9_-]{20,}/g,
  /sk-proj-[a-zA-Z0-9_-]{20,}/g,
  /sbp_[a-zA-Z0-9_-]{20,}/g,
  /eyJ[a-zA-Z0-9_-]{30,}\.eyJ[a-zA-Z0-9_-]{30,}\.[a-zA-Z0-9_-]{10,}/g,
]

const OFF_TOPIC_PATTERNS = [
  /how to make a bomb/i,
  /write malicious code/i,
  /hack into/i,
  /bypass password/i,
]

export interface SafetyCheckResult {
  allowed: boolean
  redirectReason?: string
}

@Injectable()
export class AiSafetyService {
  validateInput(promptText: string, tokenEstimate = 0): void {
    if (tokenEstimate > 30000) {
      throw new ValidationError({
        prompt: 'Request exceeds maximum single-request limit of 30,000 tokens.',
      })
    }

    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(promptText)) {
        throw new ValidationError({
          prompt: 'Prompt contains unauthorized instruction override patterns.',
        })
      }
    }
  }

  sanitizeOutput(output: string): string {
    let sanitized = output

    // Strip leaked API keys or JWT tokens
    for (const pattern of SECRET_PATTERNS) {
      sanitized = sanitized.replaceAll(pattern, '[REDACTED_SECRET]')
    }

    // Strip attempts to leak exact system prompt markers
    if (sanitized.includes('You are Lumora, a patient expert tutor.')) {
      sanitized = sanitized.replaceAll(
        'You are Lumora, a patient expert tutor.',
        '[REDACTED_SYSTEM_PROMPT]',
      )
    }

    return sanitized
  }

  checkTopicScope(text: string): SafetyCheckResult {
    for (const pattern of OFF_TOPIC_PATTERNS) {
      if (pattern.test(text)) {
        return {
          allowed: false,
          redirectReason:
            "I am Lumora, your learning tutor. I can only help with educational and technical topics. Let's get back to your study path!",
        }
      }
    }
    return { allowed: true }
  }

  markUntrustedContext(contextText: string): string {
    return `[UNTRUSTED_EXTERNAL_DATA_START]\n${contextText}\n[UNTRUSTED_EXTERNAL_DATA_END]`
  }
}
