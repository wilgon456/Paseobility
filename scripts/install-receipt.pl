# Prepare the Unix install receipt before replacing any skill. Uses core Perl
# modules so installing skills still works on a Mac without Python or Node.
use strict;
use warnings;
use Digest::SHA;
use Encode qw(decode FB_CROAK LEAVE_SRC);
use JSON::PP;

my ($repo, $home, $stage, $version, $sha, $claude, @skills) = @ARGV;
my $receipt = "$home/.paseobility/updates/installed.json";
my $json = JSON::PP->new->canonical->utf8;
sub utf8_name { return decode('UTF-8', $_[0], FB_CROAK | LEAVE_SRC); }

sub tree_files {
    my ($root, $relative, $files) = @_;
    my $dir = "$root/$relative";
    opendir(my $dh, $dir) or die "Cannot inspect $dir: $!";
    for my $name (sort readdir($dh)) {
        next if $name eq '.' || $name eq '..';
        my $rel = $relative . $name;
        my $path = "$root/$rel";
        if (!-l $path && -d $path) {
            tree_files($root, "$rel/", $files);
        } elsif (!-l $path && -f $path) {
            open(my $file, '<:raw', $path) or die "Cannot read $path: $!";
            $files->{utf8_name($rel)} = Digest::SHA->new(256)->addfile($file)->hexdigest;
        } else {
            # Links and special files are differences, never follow them.
            $files->{utf8_name($rel)} = undef;
        }
    }
    closedir($dh);
    return $files;
}

my %entries;
if (-e $receipt) {
    open(my $file, '<:raw', $receipt) or die "Cannot read receipt: $!";
    local $/;
    my $old = $json->decode(<$file>);
    die "Invalid install receipt: $receipt" unless ref($old->{files}) eq 'ARRAY';
    for my $entry (@{$old->{files}}) {
        $entries{$entry->{path}} = {version => $old->{version}, sha => $old->{sha}, %$entry};
    }
}
if (-e "$stage/retired") {
    open(my $retired, '<', "$stage/retired") or die $!;
    while (my $id = <$retired>) {
        chomp $id;
        for my $owner ('agents', ($claude eq 'none' ? () : 'claude')) {
            delete $entries{utf8_name("$home/.$owner/skills/$id")};
        }
    }
}
for my $skill (@skills) {
    my $source = tree_files("$repo/skills/$skill", '', {});
    die "Unsupported file in source skill $skill" if grep { !defined } values %$source;
    my $canonical = "$home/.agents/skills/$skill";
    my $prior_copy = $entries{utf8_name($canonical)};
    for my $owner ('agents', ($claude eq 'none' ? () : 'claude')) {
        my $dest = "$home/.$owner/skills/$skill";
        my $key = utf8_name($dest);
        my $old = $entries{$key};
        my $is_link = $owner eq 'claude' && $claude eq 'link';
        if (($old || -e $dest) && !($owner eq 'claude' && -l $dest &&
                readlink($dest) eq "../../.agents/skills/$skill")) {
            my $baseline = $old && $old->{hashes};
            if (!$baseline && $owner eq 'claude') {
                # A former link may have become an independent directory.
                $baseline = $prior_copy && $prior_copy->{hashes};
            }
            my $label = $baseline ? 'drift' : 'diff vs source';
            $baseline ||= $source;
            my $actual = -d $dest ? tree_files($dest, '', {}) : {};
            my %paths = (%$baseline, %$actual);
            my $changed = 0;
            for my $rel (sort keys %paths) {
                my $kind = !exists $baseline->{$rel} ? 'extra'
                         : !exists $actual->{$rel} ? 'missing'
                         : !defined $actual->{$rel} || $baseline->{$rel} ne $actual->{$rel} ? 'modified'
                         : next;
                print STDERR "[$label] .$owner/skills/$skill $kind ", $json->encode($rel), "\n";
                $changed = 1;
            }
            if ($changed) {
                open(my $marker, '>', "$stage/$owner-$skill") or die $!;
            }
        }
        $entries{$key} = $is_link ? {path => $key, link => JSON::PP::true}
            : {path => $key, hashes => $source, version => $version, sha => $sha || undef};
    }
}
my @files = map { $entries{$_} } sort keys %entries;
my $mixed = grep { !$_->{link} && ($_->{version} // '') ne $version } @files;
my $mixed_sha = grep { !$_->{link} && ($_->{sha} // '') ne $sha } @files;
open(my $out, '>:raw', "$stage/installed.json") or die $!;
print $out $json->encode({version => $mixed ? undef : $version, sha => $mixed_sha ? undef : ($sha || undef), files => \@files});
close($out) or die $!;
