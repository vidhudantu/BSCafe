'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

export default function Home() {
  const [jobDescription, setJobDescription] = useState('');
  const [step, setStep] = useState<'input' | 'parsing' | 'analyzing' | 'results'>('input');
  const [parseProgress, setParseProgress] = useState({ current: 0, total: 0 });
  const [analyzeProgress, setAnalyzeProgress] = useState({ current: 0, total: 0 });
  const [results, setResults] = useState<any[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<any>(null);
  const [deepDiveMessages, setDeepDiveMessages] = useState<any[]>([]);
  const [isLoadingDeepDive, setIsLoadingDeepDive] = useState(false);

  const handleStartAnalysis = async () => {
    if (!jobDescription.trim()) {
      alert('Please enter a job description');
      return;
    }

    // Step 1: Parse resumes
    setStep('parsing');
    setParseProgress({ current: 0, total: 0 });

    try {
      const parseResponse = await fetch('/api/parse-resumes', {
        method: 'POST',
      });

      const reader = parseResponse.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = JSON.parse(line.slice(6));

              if (data.type === 'total') {
                setParseProgress((prev) => ({ ...prev, total: data.count }));
              } else if (data.type === 'completed' || data.type === 'cached' || data.type === 'error') {
                setParseProgress((prev) => ({ ...prev, current: data.progress }));
              } else if (data.type === 'done') {
                console.log('Parsing complete:', data);
              }
            }
          }
        }
      }

      // Step 2: Analyze resumes
      setStep('analyzing');
      setAnalyzeProgress({ current: 0, total: 0 });

      const analyzeResponse = await fetch('/api/analyze/initial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobDescription }),
      });

      const analyzeReader = analyzeResponse.body?.getReader();

      if (analyzeReader) {
        while (true) {
          const { done, value } = await analyzeReader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = JSON.parse(line.slice(6));

              if (data.type === 'start') {
                setAnalyzeProgress((prev) => ({ ...prev, total: data.total }));
              } else if (data.type === 'progress') {
                setAnalyzeProgress({ current: data.analyzed, total: data.total });
              } else if (data.type === 'complete') {
                setResults(data.results);
                setStep('results');
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Analysis error:', error);
      alert('Error during analysis. Check console for details.');
      setStep('input');
    }
  };

  const handleDeepDive = async (candidate: any) => {
    setSelectedCandidate(candidate);
    setDeepDiveMessages([]);
    setIsLoadingDeepDive(true);

    try {
      const response = await fetch('/api/analyze/deep-dive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeId: candidate.resumeId,
          jobDescription,
        }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = JSON.parse(line.slice(6));

              if (data.type === 'agent_message') {
                setDeepDiveMessages((prev) => [...prev, data]);
              } else if (data.type === 'complete') {
                console.log('Deep dive complete:', data);
                setIsLoadingDeepDive(false);
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Deep dive error:', error);
      setIsLoadingDeepDive(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">AI Resume Screener</h1>
          <p className="text-gray-600">Multi-agent AI analysis for smarter hiring decisions</p>
        </header>

        {step === 'input' && (
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle>Enter Job Description</CardTitle>
              <CardDescription>
                Describe the role you're hiring for. The AI will analyze all resumes and rank candidates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="E.g., We're looking for a Senior R&D Head with 10+ years of pharmaceutical experience..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="min-h-[200px]"
              />
              <Button onClick={handleStartAnalysis} className="w-full" size="lg">
                Start Analysis
              </Button>
            </CardContent>
          </Card>
        )}

        {step === 'parsing' && (
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle>Parsing Resumes...</CardTitle>
              <CardDescription>Reading and extracting data from resume files</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={(parseProgress.current / parseProgress.total) * 100} />
              <p className="text-sm text-gray-600">
                {parseProgress.current} / {parseProgress.total} resumes processed
              </p>
            </CardContent>
          </Card>
        )}

        {step === 'analyzing' && (
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle>Analyzing Candidates...</CardTitle>
              <CardDescription>AI is evaluating each resume against the job requirements</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={(analyzeProgress.current / analyzeProgress.total) * 100} />
              <p className="text-sm text-gray-600">
                {analyzeProgress.current} / {analyzeProgress.total} candidates analyzed
              </p>
            </CardContent>
          </Card>
        )}

        {step === 'results' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left: Candidate List */}
            <div className="lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle>Top Candidates</CardTitle>
                  <CardDescription>{results.length} matches found</CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[600px]">
                    <div className="space-y-2">
                      {results.map((candidate, idx) => (
                        <Card
                          key={idx}
                          className="cursor-pointer hover:bg-gray-50 transition-colors"
                          onClick={() => setSelectedCandidate(candidate)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between mb-2">
                              <h3 className="font-semibold">{candidate.candidateName}</h3>
                              <Badge variant={candidate.matchScore >= 80 ? 'default' : 'secondary'}>
                                {candidate.matchScore}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600">{candidate.currentRole}</p>
                            <p className="text-xs text-gray-500 mt-1">
                              {candidate.yearsExperience} years experience
                            </p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>

            {/* Right: Candidate Details */}
            <div className="lg:col-span-2">
              {selectedCandidate ? (
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle>{selectedCandidate.candidateName}</CardTitle>
                        <CardDescription>{selectedCandidate.currentRole}</CardDescription>
                      </div>
                      <Badge variant="outline" className="text-lg px-4 py-1">
                        {selectedCandidate.matchScore}% Match
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div>
                      <h3 className="font-semibold mb-2">Key Skills</h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedCandidate.keySkills.map((skill: string, idx: number) => (
                          <Badge key={idx} variant="secondary">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-2 text-green-700">Strengths</h3>
                      <ul className="list-disc list-inside space-y-1">
                        {selectedCandidate.strengths.map((strength: string, idx: number) => (
                          <li key={idx} className="text-sm text-gray-700">
                            {strength}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-2 text-orange-700">Concerns</h3>
                      <ul className="list-disc list-inside space-y-1">
                        {selectedCandidate.concerns.map((concern: string, idx: number) => (
                          <li key={idx} className="text-sm text-gray-700">
                            {concern}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-2">Summary</h3>
                      <p className="text-sm text-gray-700">{selectedCandidate.relevanceSummary}</p>
                    </div>

                    <Button onClick={() => handleDeepDive(selectedCandidate)} className="w-full" disabled={isLoadingDeepDive}>
                      {isLoadingDeepDive ? 'AI Agents Discussing...' : 'Run Deep Dive Analysis'}
                    </Button>

                    {deepDiveMessages.length > 0 && (
                      <div className="mt-6 space-y-4">
                        <h3 className="font-semibold text-lg">AI Agent Discussion</h3>
                        <ScrollArea className="h-[400px] border rounded-lg p-4">
                          <div className="space-y-4">
                            {deepDiveMessages.map((msg, idx) => (
                              <div key={idx} className="border-l-4 pl-4" style={{ borderColor: msg.color }}>
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-2xl">{msg.avatar}</span>
                                  <span className="font-semibold">{msg.agentName}</span>
                                </div>
                                <p className="text-sm text-gray-700 whitespace-pre-wrap">{msg.message}</p>
                              </div>
                            ))}
                          </div>
                        </ScrollArea>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-12 text-center text-gray-500">
                    Select a candidate to view details
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
