import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, getQueryFn } from '@/lib/queryClient';
import { createTest } from '@/lib/cloudflare-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ArrowLeft } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import type { TrainingProgram } from '@shared/schema';

export default function CreateTest() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  
  const [testData, setTestData] = useState({
    trainingProgramId: 0,
    title: '',
    description: '',
    passingScore: 70,
    timeLimitMinutes: 30,
    isPublished: false
  });

  // Query training programs for the dropdown
  const { data: programs, isLoading: isLoadingPrograms } = useQuery<{ data: TrainingProgram[] }>({
    queryKey: ['/api/training-programs'],
    staleTime: 10000,
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
  });

  // Create test mutation
  const createTestMutation = useMutation({
    mutationFn: (data: any) => createTest(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['/api/tests'] });
      toast({
        title: "Test created",
        description: "The test has been successfully created. You can now add questions.",
      });
      // Redirect to edit page to add questions
      if (response.data?.id) {
        setLocation(`/admin/tests/edit/${response.data.id}`);
      } else {
        setLocation('/admin');
      }
    },
    onError: (error) => {
      toast({
        title: "Error creating test",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!testData.trainingProgramId) {
      toast({
        title: "Validation error",
        description: "Please select a training program",
        variant: "destructive",
      });
      return;
    }

    if (!testData.title.trim()) {
      toast({
        title: "Validation error",
        description: "Please enter a test title",
        variant: "destructive",
      });
      return;
    }
    
    createTestMutation.mutate(testData);
  };

  if (isLoadingPrograms) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <Link href="/admin">
          <Button variant="ghost" className="mb-6">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Admin
          </Button>
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>Create New Test</CardTitle>
            <CardDescription>
              Create a new test for a training program. You can add questions after creating the test.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="trainingProgramId">Training Program *</Label>
                <Select
                  value={testData.trainingProgramId.toString()}
                  onValueChange={(value) => setTestData({ ...testData, trainingProgramId: parseInt(value) })}
                >
                  <SelectTrigger id="trainingProgramId">
                    <SelectValue placeholder="Select a training program" />
                  </SelectTrigger>
                  <SelectContent>
                    {programs?.data?.map((program) => (
                      <SelectItem key={program.id} value={program.id.toString()}>
                        {program.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Test Title *</Label>
                <Input
                  id="title"
                  value={testData.title}
                  onChange={(e) => setTestData({ ...testData, title: e.target.value })}
                  placeholder="e.g., Final Assessment"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={testData.description}
                  onChange={(e) => setTestData({ ...testData, description: e.target.value })}
                  placeholder="Describe what this test covers..."
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="passingScore">Passing Score (%)</Label>
                  <Input
                    id="passingScore"
                    type="number"
                    min="0"
                    max="100"
                    value={testData.passingScore}
                    onChange={(e) => setTestData({ ...testData, passingScore: parseInt(e.target.value) })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="timeLimitMinutes">Time Limit (minutes)</Label>
                  <Input
                    id="timeLimitMinutes"
                    type="number"
                    min="0"
                    value={testData.timeLimitMinutes}
                    onChange={(e) => setTestData({ ...testData, timeLimitMinutes: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="isPublished"
                  checked={testData.isPublished}
                  onCheckedChange={(checked) => setTestData({ ...testData, isPublished: checked })}
                />
                <Label htmlFor="isPublished">Publish test (make it available to participants)</Label>
              </div>

              <div className="flex gap-4">
                <Button
                  type="submit"
                  disabled={createTestMutation.isPending}
                >
                  {createTestMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Test
                </Button>
                <Link href="/admin">
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
