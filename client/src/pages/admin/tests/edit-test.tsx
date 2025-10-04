import { useState, useEffect } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, getQueryFn } from '@/lib/queryClient';
import { updateTest, getTestQuestions, createTestQuestion, updateTestQuestion, deleteTestQuestion } from '@/lib/cloudflare-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ArrowLeft, Plus, Trash2, Pencil } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { TrainingProgram } from '@shared/schema';

export default function EditTest() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { id } = useParams();
  const testId = parseInt(id!);
  
  const [testData, setTestData] = useState({
    title: '',
    description: '',
    passingScore: 70,
    timeLimitMinutes: 30,
    isPublished: false
  });

  const [questionForm, setQuestionForm] = useState({
    questionText: '',
    questionType: 'multiple_choice',
    options: ['', '', '', ''],
    correctAnswer: '0',
    points: 1,
    displayOrder: 0
  });

  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);

  // Query test
  const { data: test, isLoading } = useQuery<{ data: any }>({
    queryKey: [`/api/tests/${testId}`],
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
    enabled: !!testId,
  });

  // Query questions
  const { data: questions, isLoading: isLoadingQuestions } = useQuery<{ data: any[] }>({
    queryKey: [`/api/tests/${testId}/questions`],
    queryFn: getQueryFn({ on401: "throw", authenticate: true }),
    enabled: !!testId,
  });

  // Update test data when query loads
  useEffect(() => {
    if (test?.data) {
      const t = test.data;
      setTestData({
        title: t.title || '',
        description: t.description || '',
        passingScore: t.passing_score || t.passingScore || 70,
        timeLimitMinutes: t.time_limit_minutes || t.timeLimitMinutes || 30,
        isPublished: t.is_published || t.isPublished || false
      });
    }
  }, [test]);

  // Update test mutation
  const updateTestMutation = useMutation({
    mutationFn: (data: any) => updateTest(testId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/tests/${testId}`] });
      queryClient.invalidateQueries({ queryKey: ['/api/tests'] });
      toast({
        title: "Test updated",
        description: "The test has been successfully updated",
      });
      setLocation('/admin?section=tests');
    },
    onError: (error) => {
      toast({
        title: "Error updating test",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Create question mutation
  const createQuestionMutation = useMutation({
    mutationFn: (data: any) => createTestQuestion(testId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/tests/${testId}/questions`] });
      toast({
        title: "Question added",
        description: "The question has been successfully added",
      });
      resetQuestionForm();
    },
    onError: (error) => {
      toast({
        title: "Error adding question",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Update question mutation
  const updateQuestionMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => updateTestQuestion(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/tests/${testId}/questions`] });
      toast({
        title: "Question updated",
        description: "The question has been successfully updated",
      });
      resetQuestionForm();
      setEditingQuestionId(null);
    },
    onError: (error) => {
      toast({
        title: "Error updating question",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Delete question mutation
  const deleteQuestionMutation = useMutation({
    mutationFn: deleteTestQuestion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/tests/${testId}/questions`] });
      toast({
        title: "Question deleted",
        description: "The question has been successfully deleted",
      });
    },
    onError: (error) => {
      toast({
        title: "Error deleting question",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    }
  });

  const handleTestUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    updateTestMutation.mutate(testData);
  };

  const resetQuestionForm = () => {
    setQuestionForm({
      questionText: '',
      questionType: 'multiple_choice',
      options: ['', '', '', ''],
      correctAnswer: '0',
      points: 1,
      displayOrder: questions?.data?.length || 0
    });
  };

  const handleQuestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!questionForm.questionText.trim()) {
      toast({
        title: "Validation error",
        description: "Please enter a question",
        variant: "destructive",
      });
      return;
    }

    const validOptions = questionForm.options.filter(opt => opt.trim());
    if (validOptions.length < 2) {
      toast({
        title: "Validation error",
        description: "Please provide at least 2 options",
        variant: "destructive",
      });
      return;
    }

    const questionData: any = {
      questionText: questionForm.questionText,
      questionType: 'multiple_choice',
      points: questionForm.points,
      displayOrder: questionForm.displayOrder,
      options: validOptions,
      correctAnswer: questionForm.correctAnswer
    };

    if (editingQuestionId) {
      updateQuestionMutation.mutate({ id: editingQuestionId, data: questionData });
    } else {
      createQuestionMutation.mutate(questionData);
    }
  };

  const handleEditQuestion = (question: any) => {
    setEditingQuestionId(question.id);
    setQuestionForm({
      questionText: question.question_text || question.questionText,
      questionType: question.question_type || question.questionType,
      options: question.options || ['', '', '', ''],
      correctAnswer: (question.correct_answer || question.correctAnswer || '0').toString(),
      points: question.points || 1,
      displayOrder: question.display_order || question.displayOrder || 0
    });
  };

  const handleAddOption = () => {
    setQuestionForm({
      ...questionForm,
      options: [...questionForm.options, '']
    });
  };

  const handleRemoveOption = (index: number) => {
    const newOptions = questionForm.options.filter((_, i) => i !== index);
    setQuestionForm({
      ...questionForm,
      options: newOptions
    });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto">
        <Link href="/admin">
          <Button variant="ghost" className="mb-6">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Admin
          </Button>
        </Link>

        <Tabs defaultValue="details" className="space-y-6">
          <TabsList>
            <TabsTrigger value="details">Test Details</TabsTrigger>
            <TabsTrigger value="questions">Questions ({questions?.data?.length || 0})</TabsTrigger>
          </TabsList>

          <TabsContent value="details">
            <Card>
              <CardHeader>
                <CardTitle>Edit Test</CardTitle>
                <CardDescription>Update test details and settings</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleTestUpdate} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="title">Test Title *</Label>
                    <Input
                      id="title"
                      value={testData.title}
                      onChange={(e) => setTestData({ ...testData, title: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={testData.description}
                      onChange={(e) => setTestData({ ...testData, description: e.target.value })}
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
                    <Label htmlFor="isPublished">Publish test</Label>
                  </div>

                  <div className="flex gap-4">
                    <Button type="submit" disabled={updateTestMutation.isPending}>
                      {updateTestMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Update Test
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="questions" className="space-y-6">
            {/* Question Form */}
            <Card>
              <CardHeader>
                <CardTitle>{editingQuestionId ? 'Edit Question' : 'Add New Question'}</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleQuestionSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="questionText">Question *</Label>
                    <Textarea
                      id="questionText"
                      value={questionForm.questionText}
                      onChange={(e) => setQuestionForm({ ...questionForm, questionText: e.target.value })}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                    <div className="space-y-2">
                      <Label htmlFor="points">Points</Label>
                      <Input
                        id="points"
                        type="number"
                        min="1"
                        value={questionForm.points}
                        onChange={(e) => setQuestionForm({ ...questionForm, points: parseInt(e.target.value) })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="displayOrder">Display Order</Label>
                      <Input
                        id="displayOrder"
                        type="number"
                        min="0"
                        value={questionForm.displayOrder}
                        onChange={(e) => setQuestionForm({ ...questionForm, displayOrder: parseInt(e.target.value) })}
                      />
                    </div>
                  </div>

                  {questionForm.questionType === 'multiple_choice' && (
                    <div className="space-y-3">
                      <Label>Options</Label>
                      {questionForm.options.map((option, index) => (
                        <div key={index} className="flex gap-2">
                          <Input
                            value={option}
                            onChange={(e) => {
                              const newOptions = [...questionForm.options];
                              newOptions[index] = e.target.value;
                              setQuestionForm({ ...questionForm, options: newOptions });
                            }}
                            placeholder={`Option ${index + 1}`}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => setQuestionForm({ ...questionForm, correctAnswer: index.toString() })}
                            className={questionForm.correctAnswer === index.toString() ? 'bg-green-100' : ''}
                          >
                            ✓
                          </Button>
                          {questionForm.options.length > 2 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoveOption(index)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                      <Button type="button" variant="outline" size="sm" onClick={handleAddOption}>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Option
                      </Button>
                    </div>
                  )}


                  <div className="flex gap-2">
                    <Button type="submit" disabled={createQuestionMutation.isPending || updateQuestionMutation.isPending}>
                      {(createQuestionMutation.isPending || updateQuestionMutation.isPending) && (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      )}
                      {editingQuestionId ? 'Update Question' : 'Add Question'}
                    </Button>
                    {editingQuestionId && (
                      <Button type="button" variant="outline" onClick={() => {
                        setEditingQuestionId(null);
                        resetQuestionForm();
                      }}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Questions List */}
            <Card>
              <CardHeader>
                <CardTitle>Questions</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoadingQuestions ? (
                  <div className="flex justify-center py-4">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {questions?.data?.map((question: any, index: number) => (
                      <Card key={question.id}>
                        <CardContent className="pt-6">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <Badge variant="outline">Q{index + 1}</Badge>
                                <Badge>{question.question_type || question.questionType}</Badge>
                                <Badge variant="secondary">{question.points} pts</Badge>
                              </div>
                              <p className="font-medium mb-2">{question.question_text || question.questionText}</p>
                              {question.options && (
                                <ul className="list-disc list-inside text-sm text-gray-600">
                                  {question.options.map((opt: string, i: number) => (
                                    <li key={i} className={(question.correct_answer || question.correctAnswer) == i ? 'text-green-600 font-medium' : ''}>
                                      {opt}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditQuestion(question)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteQuestionMutation.mutate(question.id)}
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                    {(!questions?.data || questions.data.length === 0) && (
                      <p className="text-center text-gray-500 py-8">No questions added yet. Add your first question above.</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
