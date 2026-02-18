import { OllamaConfig } from '@/types/agent';

const DEFAULT_CONFIG: OllamaConfig = {
  baseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
  model: process.env.OLLAMA_MODEL || 'llama3.2',
  temperature: 0.7,
  maxTokens: 4096,
};

export interface OllamaGenerateOptions {
  temperature?: number;
  systemPrompt?: string;
  maxTokens?: number;
  format?: 'json' | 'text';
}

export interface OllamaResponse {
  response: string;
  done: boolean;
  context?: number[];
}

/**
 * Generate a completion from Ollama
 */
export async function generateCompletion(
  prompt: string,
  options?: OllamaGenerateOptions
): Promise<string> {
  const config = { ...DEFAULT_CONFIG, ...options };

  try {
    const response = await fetch(`${config.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        prompt: options?.systemPrompt
          ? `${options.systemPrompt}\n\nUser: ${prompt}`
          : prompt,
        stream: false,
        options: {
          temperature: config.temperature,
          num_predict: config.maxTokens,
        },
        format: options?.format === 'json' ? 'json' : undefined,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`);
    }

    const data: OllamaResponse = await response.json();
    return data.response;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to generate completion: ${error.message}`);
    }
    throw new Error('Failed to generate completion: Unknown error');
  }
}

/**
 * Stream a completion from Ollama
 * @param prompt - The prompt to send
 * @param onChunk - Callback for each chunk of text
 * @param options - Generation options
 */
export async function streamCompletion(
  prompt: string,
  onChunk: (text: string) => void,
  options?: OllamaGenerateOptions
): Promise<string> {
  const config = { ...DEFAULT_CONFIG, ...options };
  let fullResponse = '';

  try {
    const response = await fetch(`${config.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        prompt: options?.systemPrompt
          ? `${options.systemPrompt}\n\nUser: ${prompt}`
          : prompt,
        stream: true,
        options: {
          temperature: config.temperature,
          num_predict: config.maxTokens,
        },
        format: options?.format === 'json' ? 'json' : undefined,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`);
    }

    if (!response.body) {
      throw new Error('Response body is null');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter(line => line.trim());

      for (const line of lines) {
        try {
          const data: OllamaResponse = JSON.parse(line);
          if (data.response) {
            fullResponse += data.response;
            onChunk(data.response);
          }
        } catch (e) {
          // Skip invalid JSON lines
          console.warn('Failed to parse JSON line:', line);
        }
      }
    }

    return fullResponse;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to stream completion: ${error.message}`);
    }
    throw new Error('Failed to stream completion: Unknown error');
  }
}

/**
 * Check if Ollama is running and accessible
 */
export async function healthCheck(): Promise<{
  healthy: boolean;
  models?: string[];
  error?: string;
}> {
  try {
    const response = await fetch(
      `${DEFAULT_CONFIG.baseUrl}/api/tags`,
      { method: 'GET' }
    );

    if (!response.ok) {
      return {
        healthy: false,
        error: `Ollama API returned status ${response.status}`,
      };
    }

    const data = await response.json();
    const models = data.models?.map((m: any) => m.name) || [];

    return {
      healthy: true,
      models,
    };
  } catch (error) {
    return {
      healthy: false,
      error:
        error instanceof Error
          ? error.message
          : 'Failed to connect to Ollama. Is it running?',
    };
  }
}

/**
 * Get list of available models
 */
export async function getAvailableModels(): Promise<string[]> {
  try {
    const response = await fetch(`${DEFAULT_CONFIG.baseUrl}/api/tags`);

    if (!response.ok) {
      throw new Error(`Failed to fetch models: ${response.statusText}`);
    }

    const data = await response.json();
    return data.models?.map((m: any) => m.name) || [];
  } catch (error) {
    throw new Error(
      `Failed to get available models: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
