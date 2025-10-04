import { ParticipantLayout } from '@/components/participant/ParticipantLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BookOpen, FileText, Video, Download, ExternalLink } from 'lucide-react';

export default function Resources() {
  const resourceCategories = [
    {
      title: 'Study Materials',
      icon: BookOpen,
      items: [
        { name: 'Training Manual', type: 'PDF', size: '2.5 MB' },
        { name: 'Quick Reference Guide', type: 'PDF', size: '1.2 MB' },
      ]
    },
    {
      title: 'Video Tutorials',
      icon: Video,
      items: [
        { name: 'Introduction to Platform', type: 'Video', duration: '10 min' },
        { name: 'Best Practices', type: 'Video', duration: '15 min' },
      ]
    },
    {
      title: 'Documentation',
      icon: FileText,
      items: [
        { name: 'User Guide', type: 'PDF', size: '3.1 MB' },
        { name: 'FAQs Document', type: 'PDF', size: '850 KB' },
      ]
    },
  ];

  return (
    <ParticipantLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Resources</h1>
          <p className="text-muted-foreground mt-2">Access study materials and helpful resources</p>
        </div>

        <div className="grid gap-6">
          {resourceCategories.map((category, index) => {
            const Icon = category.icon;
            return (
              <Card key={index}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Icon className="h-5 w-5 text-primary" />
                    <CardTitle>{category.title}</CardTitle>
                  </div>
                  <CardDescription>Download and access learning materials</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {category.items.map((item, itemIndex) => (
                      <div key={itemIndex} className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center">
                            <FileText className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">{item.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {item.type} • {(item as any).size || (item as any).duration}
                            </p>
                          </div>
                        </div>
                        <Button size="sm" variant="ghost">
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>External Resources</CardTitle>
            <CardDescription>Additional learning materials and references</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button variant="outline" className="w-full justify-start" asChild>
                <a href="https://www.example.com" target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Official Documentation
                </a>
              </Button>
              <Button variant="outline" className="w-full justify-start" asChild>
                <a href="https://www.example.com" target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Video Learning Portal
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </ParticipantLayout>
  );
}
