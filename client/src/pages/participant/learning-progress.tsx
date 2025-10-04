import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { ParticipantLayout } from '@/components/participant/ParticipantLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Trophy, TrendingUp, Clock, Target, Award } from 'lucide-react';

interface Enrollment {
  id: number;
  program_title: string;
  test_completed: boolean;
  test_score?: number;
  passing_score?: number;
}

export default function LearningProgress() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const fetchEnrollments = async () => {
      const storedParticipant = sessionStorage.getItem('participant');
      if (!storedParticipant) {
        setLocation('/participant/login');
        return;
      }

      const participant = JSON.parse(storedParticipant);
      
      try {
        const response = await fetch(`/api/enrollments?participantId=${participant.id}`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        });
        const data = await response.json();
        if (data.success) {
          setEnrollments(data.data);
        }
      } catch (error) {
        console.error('Failed to fetch enrollments:', error);
      }
    };

    fetchEnrollments();
  }, []);

  const completedCourses = enrollments.filter(e => e.test_completed).length;
  const totalCourses = enrollments.length;
  const testsPassedCount = enrollments.filter(e => 
    e.test_completed && 
    e.test_score !== undefined && 
    e.test_score !== null &&
    (e.passing_score !== undefined ? e.test_score >= e.passing_score : e.test_score >= 70)
  ).length;
  const testsFailedCount = enrollments.filter(e => 
    e.test_completed && 
    e.test_score !== undefined && 
    e.test_score !== null &&
    (e.passing_score !== undefined ? e.test_score < e.passing_score : e.test_score < 70)
  ).length;
  
  // Calculate average score only from completed tests
  const completedTestsWithScores = enrollments.filter(e => 
    e.test_completed && e.test_score !== undefined && e.test_score !== null
  );
  const averageScore = completedTestsWithScores.length > 0
    ? Math.round(completedTestsWithScores.reduce((sum, e) => sum + (e.test_score || 0), 0) / completedTestsWithScores.length)
    : 0;
  
  // Overall progress based on passed tests vs total enrollments
  const completionRate = totalCourses > 0 ? (testsPassedCount / totalCourses) * 100 : 0;
  
  // Calculate estimated time invested (assuming 2 hours per completed course)
  const timeInvested = completedCourses * 2;
  
  // Calculate learning streak (days since first enrollment)
  const learningStreak = enrollments.length > 0 
    ? Math.floor((Date.now() - new Date(enrollments[enrollments.length - 1].enrolled_at || Date.now()).getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  return (
    <ParticipantLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Learning Progress</h1>
          <p className="text-muted-foreground mt-2">Track your learning journey and achievements</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Completion Rate
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold">{Math.round(completionRate)}%</div>
                <Target className="h-10 w-10 text-blue-500" />
              </div>
              <Progress value={completionRate} className="mt-2 h-2" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Tests Passed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold">{testsPassedCount}/{totalCourses}</div>
                <Award className="h-10 w-10 text-green-500" />
              </div>
              {testsFailedCount > 0 && (
                <p className="text-xs text-red-600 mt-2">{testsFailedCount} failed</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Average Score
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold">{Math.round(averageScore)}%</div>
                <Trophy className="h-10 w-10 text-amber-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Learning Streak
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold">{learningStreak} {learningStreak === 1 ? 'day' : 'days'}</div>
                <TrendingUp className="h-10 w-10 text-purple-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Course Progress</CardTitle>
            <CardDescription>Your performance in each program</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {enrollments.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No enrollments yet</p>
              ) : (
                enrollments.map((enrollment) => {
                  const isPassed = enrollment.test_completed && 
                    enrollment.test_score !== undefined && 
                    enrollment.passing_score !== undefined && 
                    enrollment.test_score >= enrollment.passing_score;
                  const isFailed = enrollment.test_completed && 
                    enrollment.test_score !== undefined && 
                    enrollment.passing_score !== undefined && 
                    enrollment.test_score < enrollment.passing_score;
                  
                  return (
                    <div key={enrollment.id} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-medium">{enrollment.program_title}</p>
                          <div className="flex items-center gap-2 mt-1">
                            {isPassed ? (
                              <>
                                <Badge className="bg-green-500">Completed</Badge>
                                <span className="text-sm text-muted-foreground">
                                  Score: {enrollment.test_score}%
                                </span>
                              </>
                            ) : isFailed ? (
                              <>
                                <Badge className="bg-red-500">Failed</Badge>
                                <span className="text-sm text-muted-foreground">
                                  Score: {enrollment.test_score}% (Required: {enrollment.passing_score}%)
                                </span>
                              </>
                            ) : (
                              <Badge variant="secondary">In Progress</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <Progress 
                        value={isPassed ? 100 : isFailed ? 100 : 50} 
                        className={`h-2 ${isFailed ? '[&>div]:bg-red-500' : ''}`}
                      />
                    </div>
                  );
                })
              )}
            </div>
            {enrollments.length > 0 && (
              <div className="mt-4 pt-4 border-t">
                <div className="flex justify-between text-sm text-muted-foreground mb-2">
                  <span>Overall Completion</span>
                  <span className="font-semibold">{Math.round(completionRate)}%</span>
                </div>
                <Progress value={completionRate} className="h-2" />
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  {testsPassedCount} passed, {testsFailedCount} failed, {totalCourses - completedCourses} pending
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Achievement Badges</CardTitle>
              <CardDescription>Unlock badges as you progress</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                {completedCourses >= 1 && (
                  <div className="text-center">
                    <div className="mx-auto w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center mb-2">
                      <Trophy className="h-8 w-8 text-blue-500" />
                    </div>
                    <p className="text-xs font-medium">First Course</p>
                  </div>
                )}
                {completedCourses >= 3 && (
                  <div className="text-center">
                    <div className="mx-auto w-16 h-16 rounded-full bg-purple-100 dark:bg-purple-950 flex items-center justify-center mb-2">
                      <Award className="h-8 w-8 text-purple-500" />
                    </div>
                    <p className="text-xs font-medium">Triple Threat</p>
                  </div>
                )}
                {averageScore >= 90 && (
                  <div className="text-center">
                    <div className="mx-auto w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-950 flex items-center justify-center mb-2">
                      <TrendingUp className="h-8 w-8 text-amber-500" />
                    </div>
                    <p className="text-xs font-medium">High Achiever</p>
                  </div>
                )}
              </div>
              {completedCourses === 0 && (
                <p className="text-center text-muted-foreground text-sm py-8">
                  Complete courses to unlock badges
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Learning Stats</CardTitle>
              <CardDescription>Your learning activity</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm">Time Invested</span>
                </div>
                <span className="font-semibold">{timeInvested > 0 ? `~${timeInvested} ${timeInvested === 1 ? 'hour' : 'hours'}` : '0 hours'}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm">Tests Passed</span>
                </div>
                <span className="font-semibold">{testsPassedCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm">Certificates Earned</span>
                </div>
                <span className="font-semibold">{testsPassedCount}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ParticipantLayout>
  );
}
